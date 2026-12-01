//! Risk guard.
//!
//! Stores each market maker's risk limits per pair and checks proposed quotes
//! against them. Only the owner can set, clear or halt their limits; checking
//! needs no authorization. A quoting bot or the quote-advisor agent can ask
//! "is this quote allowed?" but can never loosen the answer.
//!
//! The contract holds no funds and places no orders. Prices and amounts use
//! 7-decimal fixed point, as on Stellar; amounts are in the pair's quote asset.

#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, Env, Symbol,
};
use tidemind_math::spread_bps;

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 120 * DAY_IN_LEDGERS;

/// Hard limits for one owner on one pair.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RiskLimits {
    /// Largest absolute inventory, in quote units.
    pub max_inventory: i128,
    /// Largest single order, in quote units.
    pub max_order: i128,
    /// Largest loss allowed in a day before quoting must stop, in quote units.
    pub max_daily_loss: i128,
    pub min_spread_bps: u32,
    pub max_spread_bps: u32,
}

/// A quote someone wants to place, with the position it would leave.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct QuoteProposal {
    pub bid_price: i128,
    pub ask_price: i128,
    pub order_size: i128,
    /// Signed inventory after the order fills, in quote units.
    pub inventory_after: i128,
    /// Realized and marked PnL so far today, in quote units. Negative is a loss.
    pub daily_pnl: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GuardState {
    pub limits: RiskLimits,
    pub halted: bool,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Guard(Address, Symbol),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NoLimits = 1,
    InvalidLimits = 2,
    Halted = 3,
    InvalidQuote = 4,
    SpreadTooTight = 5,
    SpreadTooWide = 6,
    OrderTooLarge = 7,
    InventoryExceeded = 8,
    DailyLossExceeded = 9,
}

#[contractevent(topics = ["limits_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LimitsSet {
    #[topic]
    pub owner: Address,
    #[topic]
    pub pair: Symbol,
    pub limits: RiskLimits,
}

#[contractevent(topics = ["halted"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct HaltChanged {
    #[topic]
    pub owner: Address,
    #[topic]
    pub pair: Symbol,
    pub halted: bool,
}

#[contractevent(topics = ["limits_cleared"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LimitsCleared {
    #[topic]
    pub owner: Address,
    #[topic]
    pub pair: Symbol,
}

fn validate_limits(limits: &RiskLimits) -> Result<(), Error> {
    let positive = limits.max_inventory > 0 && limits.max_order > 0 && limits.max_daily_loss >= 0;
    let spreads = limits.min_spread_bps > 0
        && limits.min_spread_bps <= limits.max_spread_bps
        && limits.max_spread_bps <= 10_000;
    if positive && spreads && limits.max_order <= limits.max_inventory {
        Ok(())
    } else {
        Err(Error::InvalidLimits)
    }
}

fn load(env: &Env, owner: &Address, pair: &Symbol) -> Option<GuardState> {
    let key = DataKey::Guard(owner.clone(), pair.clone());
    let state = env.storage().persistent().get(&key);
    if state.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    state
}

fn save(env: &Env, owner: &Address, pair: &Symbol, state: &GuardState) {
    let key = DataKey::Guard(owner.clone(), pair.clone());
    env.storage().persistent().set(&key, state);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

/// Pure check of a proposal against limits. Shared by the contract and its tests.
pub fn check(state: &GuardState, proposal: &QuoteProposal) -> Result<(), Error> {
    if state.halted {
        return Err(Error::Halted);
    }
    let limits = &state.limits;
    if proposal.order_size <= 0 {
        return Err(Error::InvalidQuote);
    }
    let spread = spread_bps(proposal.bid_price, proposal.ask_price).ok_or(Error::InvalidQuote)?;
    if spread < limits.min_spread_bps {
        return Err(Error::SpreadTooTight);
    }
    if spread > limits.max_spread_bps {
        return Err(Error::SpreadTooWide);
    }
    if proposal.order_size > limits.max_order {
        return Err(Error::OrderTooLarge);
    }
    if proposal
        .inventory_after
        .checked_abs()
        .ok_or(Error::InvalidQuote)?
        > limits.max_inventory
    {
        return Err(Error::InventoryExceeded);
    }
    if proposal.daily_pnl < 0
        && proposal
            .daily_pnl
            .checked_neg()
            .ok_or(Error::InvalidQuote)?
            >= limits.max_daily_loss
    {
        return Err(Error::DailyLossExceeded);
    }
    Ok(())
}

#[contract]
pub struct RiskGuard;

#[contractimpl]
impl RiskGuard {
    /// Sets or replaces the owner's limits for a pair. Keeps the current halt state.
    pub fn set_limits(
        env: Env,
        owner: Address,
        pair: Symbol,
        limits: RiskLimits,
    ) -> Result<(), Error> {
        owner.require_auth();
        validate_limits(&limits)?;
        let halted = load(&env, &owner, &pair)
            .map(|state| state.halted)
            .unwrap_or(false);
        save(
            &env,
            &owner,
            &pair,
            &GuardState {
                limits: limits.clone(),
                halted,
            },
        );
        LimitsSet {
            owner,
            pair,
            limits,
        }
        .publish(&env);
        Ok(())
    }

    /// Kill switch. While halted, every quote check fails.
    pub fn set_halted(env: Env, owner: Address, pair: Symbol, halted: bool) -> Result<(), Error> {
        owner.require_auth();
        let mut state = load(&env, &owner, &pair).ok_or(Error::NoLimits)?;
        state.halted = halted;
        save(&env, &owner, &pair, &state);
        HaltChanged {
            owner,
            pair,
            halted,
        }
        .publish(&env);
        Ok(())
    }

    pub fn clear_limits(env: Env, owner: Address, pair: Symbol) -> Result<(), Error> {
        owner.require_auth();
        let key = DataKey::Guard(owner.clone(), pair.clone());
        if !env.storage().persistent().has(&key) {
            return Err(Error::NoLimits);
        }
        env.storage().persistent().remove(&key);
        LimitsCleared { owner, pair }.publish(&env);
        Ok(())
    }

    pub fn state(env: Env, owner: Address, pair: Symbol) -> Option<GuardState> {
        load(&env, &owner, &pair)
    }

    /// Returns Ok when the proposal is inside every limit, or the first limit it breaks.
    /// Read-only and open to anyone; it cannot change any state.
    pub fn check_quote(
        env: Env,
        owner: Address,
        pair: Symbol,
        proposal: QuoteProposal,
    ) -> Result<(), Error> {
        let state = load(&env, &owner, &pair).ok_or(Error::NoLimits)?;
        check(&state, &proposal)
    }
}

#[cfg(test)]
mod test;
