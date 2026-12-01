//! Venue registry.
//!
//! An admin-curated list of the liquidity venues Tidemind trusts, with the
//! contract address the router should talk to for each Soroban AMM. It holds
//! no funds and makes no external calls. Off-chain routing reads it so that a
//! venue can be paused for everyone by one on-chain transaction.

#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, Env, Symbol, Vec,
};

/// Most venues the registry will hold. Keeps `venues()` bounded.
pub const MAX_VENUES: u32 = 64;

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 90 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum VenueKind {
    Sdex,
    ClassicPool,
    SorobanAmm,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum VenueStatus {
    Active,
    Degraded,
    Paused,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Venue {
    pub id: Symbol,
    pub kind: VenueKind,
    pub status: VenueStatus,
    /// Router or pool contract for Soroban AMMs. Classic venues have none.
    pub contract: Option<Address>,
    pub fee_bps: u32,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Admin,
    PendingAdmin,
    Index,
    Venue(Symbol),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    VenueNotFound = 1,
    InvalidFee = 2,
    MissingContract = 3,
    UnexpectedContract = 4,
    RegistryFull = 5,
    NoPendingAdmin = 6,
}

#[contractevent(topics = ["venue_upserted"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VenueUpserted {
    #[topic]
    pub id: Symbol,
    pub status: VenueStatus,
}

#[contractevent(topics = ["venue_status"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VenueStatusChanged {
    #[topic]
    pub id: Symbol,
    pub status: VenueStatus,
}

#[contractevent(topics = ["venue_removed"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VenueRemoved {
    #[topic]
    pub id: Symbol,
}

#[contractevent(topics = ["admin_changed"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminChanged {
    pub admin: Address,
}

#[contract]
pub struct VenueRegistry;

fn admin(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&DataKey::Admin)
        .expect("admin is set in the constructor")
}

fn require_admin(env: &Env) {
    admin(env).require_auth();
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

fn index(env: &Env) -> Vec<Symbol> {
    env.storage()
        .instance()
        .get(&DataKey::Index)
        .unwrap_or(Vec::new(env))
}

fn validate(venue: &Venue) -> Result<(), Error> {
    if venue.fee_bps > 10_000 {
        return Err(Error::InvalidFee);
    }
    match (venue.kind, &venue.contract) {
        (VenueKind::SorobanAmm, None) => Err(Error::MissingContract),
        (VenueKind::Sdex | VenueKind::ClassicPool, Some(_)) => Err(Error::UnexpectedContract),
        _ => Ok(()),
    }
}

#[contractimpl]
impl VenueRegistry {
    pub fn __constructor(env: Env, admin: Address) {
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage()
            .instance()
            .set(&DataKey::Index, &Vec::<Symbol>::new(&env));
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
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

    /// Adds a venue or replaces an existing one with the same id.
    pub fn upsert_venue(env: Env, venue: Venue) -> Result<(), Error> {
        require_admin(&env);
        validate(&venue)?;

        let mut ids = index(&env);
        if !ids.contains(&venue.id) {
            if ids.len() >= MAX_VENUES {
                return Err(Error::RegistryFull);
            }
            ids.push_back(venue.id.clone());
            env.storage().instance().set(&DataKey::Index, &ids);
        }

        let key = DataKey::Venue(venue.id.clone());
        env.storage().persistent().set(&key, &venue);
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        VenueUpserted {
            id: venue.id,
            status: venue.status,
        }
        .publish(&env);
        Ok(())
    }

    /// Pauses, degrades or reactivates a venue without touching its config.
    pub fn set_status(env: Env, id: Symbol, status: VenueStatus) -> Result<(), Error> {
        require_admin(&env);
        let key = DataKey::Venue(id.clone());
        let mut venue: Venue = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::VenueNotFound)?;
        venue.status = status;
        env.storage().persistent().set(&key, &venue);
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        VenueStatusChanged { id, status }.publish(&env);
        Ok(())
    }

    pub fn remove_venue(env: Env, id: Symbol) -> Result<(), Error> {
        require_admin(&env);
        let key = DataKey::Venue(id.clone());
        if !env.storage().persistent().has(&key) {
            return Err(Error::VenueNotFound);
        }
        env.storage().persistent().remove(&key);
        let mut ids = index(&env);
        if let Some(position) = ids.first_index_of(&id) {
            ids.remove(position);
        }
        env.storage().instance().set(&DataKey::Index, &ids);
        VenueRemoved { id }.publish(&env);
        Ok(())
    }

    pub fn venue(env: Env, id: Symbol) -> Option<Venue> {
        env.storage().persistent().get(&DataKey::Venue(id))
    }

    /// Every registered venue, in registration order.
    pub fn venues(env: Env) -> Vec<Venue> {
        let mut out = Vec::new(&env);
        for id in index(&env).iter() {
            if let Some(venue) = env
                .storage()
                .persistent()
                .get::<_, Venue>(&DataKey::Venue(id))
            {
                out.push_back(venue);
            }
        }
        out
    }

    /// Venues the router may use right now: everything not paused.
    pub fn routable_venues(env: Env) -> Vec<Venue> {
        let mut out = Vec::new(&env);
        for venue in Self::venues(env.clone()).iter() {
            if venue.status != VenueStatus::Paused {
                out.push_back(venue);
            }
        }
        out
    }
}

#[cfg(test)]
mod test;
