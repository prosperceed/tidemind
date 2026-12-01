extern crate std;

use super::*;
use soroban_sdk::testutils::{Address as _, MockAuth, MockAuthInvoke};
use soroban_sdk::{symbol_short, IntoVal};

const UNIT: i128 = 10_000_000;

fn setup() -> (Env, Address, RiskGuardClient<'static>) {
    let env = Env::default();
    let id = env.register(RiskGuard, ());
    let client = RiskGuardClient::new(&env, &id);
    let owner = Address::generate(&env);
    (env, owner, client)
}

fn limits() -> RiskLimits {
    RiskLimits {
        max_inventory: 5_000 * UNIT,
        max_order: 500 * UNIT,
        max_daily_loss: 150 * UNIT,
        min_spread_bps: 20,
        max_spread_bps: 250,
    }
}

/// 60 bps around a 1.00 mid, 250 units, comfortably inside every limit.
fn proposal() -> QuoteProposal {
    QuoteProposal {
        bid_price: 9_970_000,
        ask_price: 10_030_000,
        order_size: 250 * UNIT,
        inventory_after: 1_000 * UNIT,
        daily_pnl: -20 * UNIT,
    }
}

#[test]
fn accepts_a_quote_inside_limits() {
    let (env, owner, client) = setup();
    env.mock_all_auths();
    let pair = symbol_short!("usdc_ngnc");
    client.set_limits(&owner, &pair, &limits());
    assert_eq!(
        client.try_check_quote(&owner, &pair, &proposal()),
        Ok(Ok(()))
    );
}

#[test]
fn rejects_each_kind_of_breach() {
    let (env, owner, client) = setup();
    env.mock_all_auths();
    let pair = symbol_short!("xlm_usdc");
    client.set_limits(&owner, &pair, &limits());

    let cases = [
        (
            QuoteProposal {
                bid_price: 9_999_000,
                ask_price: 10_001_000,
                ..proposal()
            },
            Error::SpreadTooTight,
        ),
        (
            QuoteProposal {
                bid_price: 9_800_000,
                ask_price: 10_200_000,
                ..proposal()
            },
            Error::SpreadTooWide,
        ),
        (
            QuoteProposal {
                order_size: 501 * UNIT,
                ..proposal()
            },
            Error::OrderTooLarge,
        ),
        (
            QuoteProposal {
                inventory_after: -5_001 * UNIT,
                ..proposal()
            },
            Error::InventoryExceeded,
        ),
        (
            QuoteProposal {
                daily_pnl: -150 * UNIT,
                ..proposal()
            },
            Error::DailyLossExceeded,
        ),
        (
            QuoteProposal {
                bid_price: 10_100_000,
                ask_price: 10_000_000,
                ..proposal()
            },
            Error::InvalidQuote,
        ),
        (
            QuoteProposal {
                order_size: 0,
                ..proposal()
            },
            Error::InvalidQuote,
        ),
    ];
    for (bad, expected) in cases {
        assert_eq!(
            client.try_check_quote(&owner, &pair, &bad),
            Err(Ok(expected))
        );
    }
}

#[test]
fn checking_needs_no_auth_and_changes_nothing() {
    let (env, owner, client) = setup();
    env.mock_all_auths();
    let pair = symbol_short!("xlm_usdc");
    client.set_limits(&owner, &pair, &limits());
    let before = client.state(&owner, &pair);

    env.set_auths(&[]);
    client.check_quote(&owner, &pair, &proposal());
    assert!(env.auths().is_empty());
    assert_eq!(client.state(&owner, &pair), before);
}

#[test]
fn kill_switch_blocks_every_quote() {
    let (env, owner, client) = setup();
    env.mock_all_auths();
    let pair = symbol_short!("xlm_usdc");
    client.set_limits(&owner, &pair, &limits());
    client.set_halted(&owner, &pair, &true);
    assert_eq!(
        client.try_check_quote(&owner, &pair, &proposal()),
        Err(Ok(Error::Halted))
    );

    client.set_limits(&owner, &pair, &limits());
    assert!(
        client.state(&owner, &pair).unwrap().halted,
        "updating limits must not lift a halt"
    );

    client.set_halted(&owner, &pair, &false);
    assert_eq!(
        client.try_check_quote(&owner, &pair, &proposal()),
        Ok(Ok(()))
    );
}

#[test]
fn only_the_owner_can_change_limits() {
    let (env, owner, client) = setup();
    let pair = symbol_short!("xlm_usdc");
    let new_limits = limits();
    env.mock_auths(&[MockAuth {
        address: &owner,
        invoke: &MockAuthInvoke {
            contract: &client.address,
            fn_name: "set_limits",
            args: (owner.clone(), pair.clone(), new_limits.clone()).into_val(&env),
            sub_invokes: &[],
        },
    }]);
    client.set_limits(&owner, &pair, &new_limits);
    assert_eq!(env.auths()[0].0, owner);
}

#[test]
#[should_panic]
fn an_agent_cannot_loosen_someone_elses_limits() {
    let (env, owner, client) = setup();
    let agent = Address::generate(&env);
    let pair = symbol_short!("xlm_usdc");
    let loose = RiskLimits {
        max_order: 5_000 * UNIT,
        ..limits()
    };
    env.mock_auths(&[MockAuth {
        address: &agent,
        invoke: &MockAuthInvoke {
            contract: &client.address,
            fn_name: "set_limits",
            args: (owner.clone(), pair.clone(), loose.clone()).into_val(&env),
            sub_invokes: &[],
        },
    }]);
    client.set_limits(&owner, &pair, &loose);
}

#[test]
fn rejects_inconsistent_limits() {
    let (env, owner, client) = setup();
    env.mock_all_auths();
    let pair = symbol_short!("xlm_usdc");
    let bad = [
        RiskLimits {
            min_spread_bps: 300,
            ..limits()
        },
        RiskLimits {
            min_spread_bps: 0,
            ..limits()
        },
        RiskLimits {
            max_order: 6_000 * UNIT,
            ..limits()
        },
        RiskLimits {
            max_inventory: 0,
            ..limits()
        },
        RiskLimits {
            max_spread_bps: 10_001,
            ..limits()
        },
    ];
    for limits in bad {
        assert_eq!(
            client.try_set_limits(&owner, &pair, &limits),
            Err(Ok(Error::InvalidLimits))
        );
    }
}

#[test]
fn limits_are_per_owner_and_per_pair() {
    let (env, owner, client) = setup();
    env.mock_all_auths();
    let other = Address::generate(&env);
    client.set_limits(&owner, &symbol_short!("xlm_usdc"), &limits());

    assert_eq!(
        client.try_check_quote(&other, &symbol_short!("xlm_usdc"), &proposal()),
        Err(Ok(Error::NoLimits))
    );
    assert_eq!(
        client.try_check_quote(&owner, &symbol_short!("eurc_usdc"), &proposal()),
        Err(Ok(Error::NoLimits))
    );
}

#[test]
fn clearing_removes_limits() {
    let (env, owner, client) = setup();
    env.mock_all_auths();
    let pair = symbol_short!("xlm_usdc");
    client.set_limits(&owner, &pair, &limits());
    client.clear_limits(&owner, &pair);
    assert_eq!(client.state(&owner, &pair), None);
    assert_eq!(
        client.try_clear_limits(&owner, &pair),
        Err(Ok(Error::NoLimits))
    );
    assert_eq!(
        client.try_set_halted(&owner, &pair, &true),
        Err(Ok(Error::NoLimits))
    );
}
