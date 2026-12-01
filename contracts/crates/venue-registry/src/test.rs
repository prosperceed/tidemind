extern crate std;

use super::*;
use soroban_sdk::testutils::{Address as _, MockAuth, MockAuthInvoke};
use soroban_sdk::{symbol_short, IntoVal};

fn setup() -> (Env, Address, VenueRegistryClient<'static>) {
    let env = Env::default();
    let admin = Address::generate(&env);
    let id = env.register(VenueRegistry, (admin.clone(),));
    let client = VenueRegistryClient::new(&env, &id);
    (env, admin, client)
}

fn sdex() -> Venue {
    Venue {
        id: symbol_short!("sdex"),
        kind: VenueKind::Sdex,
        status: VenueStatus::Active,
        contract: None,
        fee_bps: 0,
    }
}

fn soroban(env: &Env) -> Venue {
    Venue {
        id: symbol_short!("soroswap"),
        kind: VenueKind::SorobanAmm,
        status: VenueStatus::Active,
        contract: Some(Address::generate(env)),
        fee_bps: 30,
    }
}

#[test]
fn admin_can_register_and_read_venues() {
    let (env, admin, client) = setup();
    env.mock_all_auths();
    client.upsert_venue(&sdex());
    client.upsert_venue(&soroban(&env));

    assert_eq!(client.admin(), admin);
    assert_eq!(client.venues().len(), 2);
    assert_eq!(client.venue(&symbol_short!("sdex")), Some(sdex()));
    assert_eq!(client.venue(&symbol_short!("nope")), None);
}

#[test]
fn upsert_replaces_without_duplicating() {
    let (env, _, client) = setup();
    env.mock_all_auths();
    client.upsert_venue(&sdex());
    let mut updated = sdex();
    updated.status = VenueStatus::Degraded;
    client.upsert_venue(&updated);
    assert_eq!(client.venues().len(), 1);
    assert_eq!(
        client.venue(&symbol_short!("sdex")).unwrap().status,
        VenueStatus::Degraded
    );
}

#[test]
fn writes_require_the_admin() {
    let (env, admin, client) = setup();
    let venue = sdex();
    env.mock_auths(&[MockAuth {
        address: &admin,
        invoke: &MockAuthInvoke {
            contract: &client.address,
            fn_name: "upsert_venue",
            args: (venue.clone(),).into_val(&env),
            sub_invokes: &[],
        },
    }]);
    client.upsert_venue(&venue);
    assert_eq!(env.auths().len(), 1);
    assert_eq!(env.auths()[0].0, admin);
}

#[test]
#[should_panic]
fn a_stranger_cannot_write() {
    let (env, _, client) = setup();
    let stranger = Address::generate(&env);
    let venue = sdex();
    env.mock_auths(&[MockAuth {
        address: &stranger,
        invoke: &MockAuthInvoke {
            contract: &client.address,
            fn_name: "upsert_venue",
            args: (venue.clone(),).into_val(&env),
            sub_invokes: &[],
        },
    }]);
    client.upsert_venue(&venue);
}

#[test]
fn rejects_invalid_venues() {
    let (env, _, client) = setup();
    env.mock_all_auths();

    let mut bad_fee = sdex();
    bad_fee.fee_bps = 10_001;
    assert_eq!(
        client.try_upsert_venue(&bad_fee),
        Err(Ok(Error::InvalidFee))
    );

    let mut no_contract = soroban(&env);
    no_contract.contract = None;
    assert_eq!(
        client.try_upsert_venue(&no_contract),
        Err(Ok(Error::MissingContract))
    );

    let mut classic_with_contract = sdex();
    classic_with_contract.contract = Some(Address::generate(&env));
    assert_eq!(
        client.try_upsert_venue(&classic_with_contract),
        Err(Ok(Error::UnexpectedContract))
    );
}

#[test]
fn paused_venues_are_not_routable() {
    let (env, _, client) = setup();
    env.mock_all_auths();
    client.upsert_venue(&sdex());
    client.upsert_venue(&soroban(&env));
    client.set_status(&symbol_short!("soroswap"), &VenueStatus::Paused);

    let routable = client.routable_venues();
    assert_eq!(routable.len(), 1);
    assert_eq!(routable.get(0).unwrap().id, symbol_short!("sdex"));
    assert_eq!(
        client.try_set_status(&symbol_short!("nope"), &VenueStatus::Active),
        Err(Ok(Error::VenueNotFound))
    );
}

#[test]
fn remove_drops_the_venue_and_its_index_entry() {
    let (env, _, client) = setup();
    env.mock_all_auths();
    client.upsert_venue(&sdex());
    client.remove_venue(&symbol_short!("sdex"));
    assert_eq!(client.venues().len(), 0);
    assert_eq!(
        client.try_remove_venue(&symbol_short!("sdex")),
        Err(Ok(Error::VenueNotFound))
    );
}

#[test]
fn registry_is_bounded() {
    let (env, _, client) = setup();
    env.mock_all_auths();
    for i in 0..MAX_VENUES {
        let mut venue = sdex();
        venue.id = Symbol::new(&env, &std::format!("v{i}"));
        client.upsert_venue(&venue);
    }
    let mut extra = sdex();
    extra.id = symbol_short!("extra");
    assert_eq!(
        client.try_upsert_venue(&extra),
        Err(Ok(Error::RegistryFull))
    );
}

#[test]
fn admin_handover_takes_two_steps() {
    let (env, _, client) = setup();
    env.mock_all_auths();
    let next = Address::generate(&env);

    assert_eq!(client.try_accept_admin(), Err(Ok(Error::NoPendingAdmin)));
    client.propose_admin(&next);
    client.accept_admin();
    assert_eq!(env.auths()[0].0, next);
    assert_eq!(client.admin(), next);
}

#[test]
fn emits_an_event_on_upsert() {
    let (env, _, client) = setup();
    env.mock_all_auths();
    client.upsert_venue(&sdex());
    assert!(!soroban_sdk::testutils::Events::all(&env.events())
        .events()
        .is_empty());
}
