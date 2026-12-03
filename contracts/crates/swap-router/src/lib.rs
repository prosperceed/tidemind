//! Swap router.
//!
//! Executes a single-venue swap for a user through an admin-approved venue
//! adapter, takes a small capped fee for the deployer, and enforces the
//! user's minimum received and deadline. The user signs the call; the router
//! never holds user funds beyond one call, except the fees it collects.
//!
//! Flow of one `swap`:
//! 1. Check the deadline, amounts and that the venue's adapter is approved.
//! 2. Move the fee (`fee_bps` of `amount_in`, rounded down) from the user to
//!    the router. Fees accrue in the router, a contract address, so no
//!    trustline is needed for any token; the admin withdraws them later.
//! 3. Move the rest from the user to the adapter and call it.
//! 4. Measure what actually reached the user. Less than `min_out` fails the
//!    whole call, so a bad or dishonest adapter cannot short the user.
//!
//! Not here yet (open issues): real Soroban AMM adapters, multi-hop and split
//! routes in one call, and a fee on the output side.

#![no_std]

use soroban_sdk::{
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype,
    panic_with_error, token, Address, Env, Symbol,
};
use tidemind_math::{mul_div, BPS};

/// Highest fee the router can ever charge: 50 bps (0.5%). Fixed in code, so
/// no admin key can set an abusive fee.
pub const MAX_FEE_BPS: u32 = 50;

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 90 * DAY_IN_LEDGERS;

/// What every venue adapter implements. The router has already sent
/// `amount_in` of `token_in` to the adapter when this is called; the adapter
/// swaps it on its venue and sends the output to `to`, returning the amount
/// it sent. The router checks the amount itself instead of trusting the
/// return value.
#[contractclient(name = "VenueAdapterClient")]
pub trait VenueAdapter {
    fn swap_exact_in(
        env: Env,
        token_in: Address,
        token_out: Address,
        amount_in: i128,
        min_out: i128,
        to: Address,
    ) -> i128;
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Admin,
    PendingAdmin,
    FeeBps,
    Paused,
    Adapter(Symbol),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    FeeTooHigh = 1,
    NoPendingAdmin = 2,
    UnknownVenue = 3,
    DeadlinePassed = 4,
    InvalidAmount = 5,
    SameToken = 6,
    SlippageExceeded = 7,
    Paused = 8,
    InsufficientFees = 9,
}

#[contractevent(topics = ["swapped"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Swapped {
    #[topic]
    pub user: Address,
    pub venue: Symbol,
    pub token_in: Address,
    pub token_out: Address,
    pub amount_in: i128,
    pub fee: i128,
    pub amount_out: i128,
}

#[contractevent(topics = ["fee_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct FeeSet {
    pub fee_bps: u32,
}

#[contractevent(topics = ["adapter_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdapterSet {
    #[topic]
    pub venue: Symbol,
    pub adapter: Option<Address>,
}

#[contractevent(topics = ["paused"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PausedSet {
    pub paused: bool,
}

#[contractevent(topics = ["fees_withdrawn"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct FeesWithdrawn {
    #[topic]
    pub token: Address,
    pub to: Address,
    pub amount: i128,
}

#[contractevent(topics = ["admin_changed"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminChanged {
    pub admin: Address,
}

#[contract]
pub struct SwapRouter;

fn admin(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&DataKey::Admin)
        .expect("admin is set in the constructor")
}

fn require_admin(env: &Env) {
    admin(env).require_auth();
    bump(env);
}

fn bump(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

fn fee_bps(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::FeeBps).unwrap_or(0)
}

/// Fee and net amount for `amount_in`. The fee rounds down, in the user's favour.
fn split_fee(amount_in: i128, fee_bps: u32) -> Option<(i128, i128)> {
    let fee = mul_div(amount_in, i128::from(fee_bps), BPS)?;
    Some((fee, amount_in.checked_sub(fee)?))
}

#[contractimpl]
impl SwapRouter {
    /// Sets the admin (the deployer's treasury key, ideally a multisig account)
    /// and the starting fee, which must not exceed `MAX_FEE_BPS`.
    pub fn __constructor(env: Env, admin: Address, fee_bps: u32) {
        if fee_bps > MAX_FEE_BPS {
            panic_with_error!(&env, Error::FeeTooHigh);
        }
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::FeeBps, &fee_bps);
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
    }

    pub fn fee_bps(env: Env) -> u32 {
        fee_bps(&env)
    }

    pub fn max_fee_bps() -> u32 {
        MAX_FEE_BPS
    }

    pub fn paused(env: Env) -> bool {
        env.storage()
            .instance()
            .get(&DataKey::Paused)
            .unwrap_or(false)
    }

    /// The adapter approved for a venue, if any.
    pub fn adapter(env: Env, venue: Symbol) -> Option<Address> {
        env.storage().persistent().get(&DataKey::Adapter(venue))
    }

    /// Fee and net input for a swap of `amount_in` at the current fee.
    pub fn quote_fee(env: Env, amount_in: i128) -> Result<(i128, i128), Error> {
        if amount_in <= 0 {
            return Err(Error::InvalidAmount);
        }
        split_fee(amount_in, fee_bps(&env)).ok_or(Error::InvalidAmount)
    }

    /// Step one of an admin handover. The new admin must accept.
    pub fn propose_admin(env: Env, new_admin: Address) {
        require_admin(&env);
        env.storage()
            .instance()
            .set(&DataKey::PendingAdmin, &new_admin);
    }

    /// Step two: the proposed admin signs to take over.
    pub fn accept_admin(env: Env) -> Result<(), Error> {
        let pending: Address = env
            .storage()
            .instance()
            .get(&DataKey::PendingAdmin)
            .ok_or(Error::NoPendingAdmin)?;
        pending.require_auth();
        env.storage().instance().set(&DataKey::Admin, &pending);
        env.storage().instance().remove(&DataKey::PendingAdmin);
        AdminChanged { admin: pending }.publish(&env);
        Ok(())
    }

    pub fn set_fee_bps(env: Env, fee_bps: u32) -> Result<(), Error> {
        require_admin(&env);
        if fee_bps > MAX_FEE_BPS {
            return Err(Error::FeeTooHigh);
        }
        env.storage().instance().set(&DataKey::FeeBps, &fee_bps);
        FeeSet { fee_bps }.publish(&env);
        Ok(())
    }

    /// Approves an adapter for a venue, or removes the approval with `None`.
    pub fn set_adapter(env: Env, venue: Symbol, adapter: Option<Address>) {
        require_admin(&env);
        let key = DataKey::Adapter(venue.clone());
        match &adapter {
            Some(address) => {
                env.storage().persistent().set(&key, address);
                env.storage()
                    .persistent()
                    .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
            }
            None => env.storage().persistent().remove(&key),
        }
        AdapterSet { venue, adapter }.publish(&env);
    }

    /// Stops or resumes every swap. Withdrawals and config keep working.
    pub fn set_paused(env: Env, paused: bool) {
        require_admin(&env);
        env.storage().instance().set(&DataKey::Paused, &paused);
        PausedSet { paused }.publish(&env);
    }

    /// Fees collected in `token` and not yet withdrawn.
    pub fn fees(env: Env, token: Address) -> i128 {
        token::TokenClient::new(&env, &token).balance(&env.current_contract_address())
    }

    /// Sends collected fees to `to`. For a classic asset, `to` needs a
    /// trustline; a contract address does not.
    pub fn withdraw_fees(env: Env, token: Address, to: Address, amount: i128) -> Result<(), Error> {
        require_admin(&env);
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let client = token::TokenClient::new(&env, &token);
        if client.balance(&env.current_contract_address()) < amount {
            return Err(Error::InsufficientFees);
        }
        let router = env.current_contract_address();
        client.transfer(&router, &to, &amount);
        FeesWithdrawn { token, to, amount }.publish(&env);
        Ok(())
    }

    /// Swaps `amount_in` of `token_in` for at least `min_out` of `token_out`
    /// on `venue`, before ledger time `deadline` (unix seconds). Signed by
    /// `user`, who pays and receives. Returns the amount received.
    #[allow(clippy::too_many_arguments)]
    pub fn swap(
        env: Env,
        user: Address,
        venue: Symbol,
        token_in: Address,
        token_out: Address,
        amount_in: i128,
        min_out: i128,
        deadline: u64,
    ) -> Result<i128, Error> {
        user.require_auth();
        if Self::paused(env.clone()) {
            return Err(Error::Paused);
        }
        if env.ledger().timestamp() > deadline {
            return Err(Error::DeadlinePassed);
        }
        if amount_in <= 0 || min_out <= 0 {
            return Err(Error::InvalidAmount);
        }
        if token_in == token_out {
            return Err(Error::SameToken);
        }
        let adapter = Self::adapter(env.clone(), venue.clone()).ok_or(Error::UnknownVenue)?;
        let (fee, net_in) = split_fee(amount_in, fee_bps(&env)).ok_or(Error::InvalidAmount)?;
        if net_in <= 0 {
            return Err(Error::InvalidAmount);
        }
        bump(&env);

        let input = token::TokenClient::new(&env, &token_in);
        if fee > 0 {
            input.transfer(&user, env.current_contract_address(), &fee);
        }
        input.transfer(&user, &adapter, &net_in);

        let output = token::TokenClient::new(&env, &token_out);
        let before = output.balance(&user);
        VenueAdapterClient::new(&env, &adapter)
            .swap_exact_in(&token_in, &token_out, &net_in, &min_out, &user);
        let received = output
            .balance(&user)
            .checked_sub(before)
            .ok_or(Error::InvalidAmount)?;
        if received < min_out {
            return Err(Error::SlippageExceeded);
        }

        Swapped {
            user,
            venue,
            token_in,
            token_out,
            amount_in,
            fee,
            amount_out: received,
        }
        .publish(&env);
        Ok(received)
    }
}

#[cfg(test)]
mod test;
