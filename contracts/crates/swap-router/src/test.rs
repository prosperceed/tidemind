extern crate std;

use super::*;
use soroban_sdk::testutils::{Address as _, Ledger};
use soroban_sdk::{contract, contractimpl, symbol_short, token::StellarAssetClient, Env};

/// Fixed-rate venue for tests: pays `amount_in * num / den` of `token_out`
/// from its own balance. With `cheat`, it pays half and ignores `min_out`.
#[contract]
struct MockAdapter;

#[contracttype]
#[derive(Clone)]
enum MockKey {
    Rate,
    Cheat,
}

#[contractimpl]
impl MockAdapter {
    pub fn __constructor(env: Env, num: i128, den: i128, cheat: bool) {
        env.storage().instance().set(&MockKey::Rate, &(num, den));
        env.storage().instance().set(&MockKey::Cheat, &cheat);
    }

    pub fn swap_exact_in(
        env: Env,
        _token_in: Address,
        token_out: Address,
        amount_in: i128,
        min_out: i128,
        to: Address,
    ) -> i128 {
        let (num, den): (i128, i128) = env.storage().instance().get(&MockKey::Rate).unwrap();
        let cheat: bool = env.storage().instance().get(&MockKey::Cheat).unwrap();
        let mut out = amount_in * num / den;
        if cheat {
            out /= 2;
        } else if out < min_out {
            panic!("min_out not met");
        }
        token::TokenClient::new(&env, &token_out).transfer(
            &env.current_contract_address(),
            &to,
            &out,
        );
        out
    }
}

struct Setup {
    env: Env,
    admin: Address,
    user: Address,
    router: SwapRouterClient<'static>,
    token_in: Address,
    token_out: Address,
    adapter: Address,
}

fn token(env: &Env) -> Address {
    env.register_stellar_asset_contract_v2(Address::generate(env))
        .address()
}

fn setup(fee_bps: u32, cheat: bool) -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);
    let admin = Address::generate(&env);
    let user = Address::generate(&env);
    let router_id = env.register(SwapRouter, (admin.clone(), fee_bps));
    let router = SwapRouterClient::new(&env, &router_id);
    let token_in = token(&env);
    let token_out = token(&env);
    // Venue pays 2 token_out per token_in.
    let adapter = env.register(MockAdapter, (2_i128, 1_i128, cheat));
    StellarAssetClient::new(&env, &token_in).mint(&user, &1_000_000_000);
    StellarAssetClient::new(&env, &token_out).mint(&adapter, &10_000_000_000);
    router.set_adapter(&symbol_short!("mock"), &Some(adapter.clone()));
    Setup {
        env,
        admin,
        user,
        router,
        token_in,
        token_out,
        adapter,
    }
}

fn balance(env: &Env, token: &Address, who: &Address) -> i128 {
    token::TokenClient::new(env, token).balance(who)
}

#[test]
fn swap_takes_the_fee_and_pays_the_user() {
    let s = setup(30, false);
    let out = s.router.swap(
        &s.user,
        &symbol_short!("mock"),
        &s.token_in,
        &s.token_out,
        &100_000_000,
        &190_000_000,
        &2_000,
    );

    // 30 bps of 100_000_000 is 300_000; the venue swaps the remaining 99_700_000.
    assert_eq!(out, 199_400_000);
    assert_eq!(balance(&s.env, &s.token_out, &s.user), 199_400_000);
    assert_eq!(balance(&s.env, &s.token_in, &s.user), 900_000_000);
    assert_eq!(s.router.fees(&s.token_in), 300_000);
    assert_eq!(balance(&s.env, &s.token_in, &s.adapter), 99_700_000);
}

#[test]
fn swap_requires_the_users_signature() {
    let s = setup(30, false);
    s.router.swap(
        &s.user,
        &symbol_short!("mock"),
        &s.token_in,
        &s.token_out,
        &10_000_000,
        &1,
        &2_000,
    );
    let auths = s.env.auths();
    assert!(auths.iter().any(|(address, _)| *address == s.user));
    assert!(!auths.iter().any(|(address, _)| *address == s.admin));
}

#[test]
fn zero_fee_sends_everything_to_the_venue() {
    let s = setup(0, false);
    let out = s.router.swap(
        &s.user,
        &symbol_short!("mock"),
        &s.token_in,
        &s.token_out,
        &10_000_000,
        &20_000_000,
        &2_000,
    );
    assert_eq!(out, 20_000_000);
    assert_eq!(s.router.fees(&s.token_in), 0);
}

#[test]
fn fee_rounds_down_in_the_users_favour() {
    let s = setup(30, false);
    assert_eq!(s.router.quote_fee(&333), (0, 333));
    assert_eq!(s.router.quote_fee(&10_000), (30, 9_970));
    assert_eq!(s.router.try_quote_fee(&0), Err(Ok(Error::InvalidAmount)));
}

#[test]
fn a_dishonest_venue_cannot_short_the_user() {
    let s = setup(30, true);
    let result = s.router.try_swap(
        &s.user,
        &symbol_short!("mock"),
        &s.token_in,
        &s.token_out,
        &100_000_000,
        &190_000_000,
        &2_000,
    );
    assert_eq!(result, Err(Ok(Error::SlippageExceeded)));
    // The whole call is reverted: no fee kept, nothing lost.
    assert_eq!(balance(&s.env, &s.token_in, &s.user), 1_000_000_000);
    assert_eq!(s.router.fees(&s.token_in), 0);
}

#[test]
fn expired_swaps_are_refused() {
    let s = setup(30, false);
    let result = s.router.try_swap(
        &s.user,
        &symbol_short!("mock"),
        &s.token_in,
        &s.token_out,
        &10_000_000,
        &1,
        &999,
    );
    assert_eq!(result, Err(Ok(Error::DeadlinePassed)));
}

#[test]
fn only_approved_venues_are_used() {
    let s = setup(30, false);
    let result = s.router.try_swap(
        &s.user,
        &symbol_short!("other"),
        &s.token_in,
        &s.token_out,
        &10_000_000,
        &1,
        &2_000,
    );
    assert_eq!(result, Err(Ok(Error::UnknownVenue)));

    s.router.set_adapter(&symbol_short!("mock"), &None);
    assert_eq!(s.router.adapter(&symbol_short!("mock")), None);
    let result = s.router.try_swap(
        &s.user,
        &symbol_short!("mock"),
        &s.token_in,
        &s.token_out,
        &10_000_000,
        &1,
        &2_000,
    );
    assert_eq!(result, Err(Ok(Error::UnknownVenue)));
}

#[test]
fn bad_amounts_and_same_token_are_refused() {
    let s = setup(30, false);
    let mock = symbol_short!("mock");
    assert_eq!(
        s.router
            .try_swap(&s.user, &mock, &s.token_in, &s.token_out, &0, &1, &2_000),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(
        s.router
            .try_swap(&s.user, &mock, &s.token_in, &s.token_out, &10, &0, &2_000),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(
        s.router
            .try_swap(&s.user, &mock, &s.token_in, &s.token_in, &10, &1, &2_000),
        Err(Ok(Error::SameToken))
    );
}

#[test]
fn pausing_stops_swaps() {
    let s = setup(30, false);
    s.router.set_paused(&true);
    assert!(s.router.paused());
    let result = s.router.try_swap(
        &s.user,
        &symbol_short!("mock"),
        &s.token_in,
        &s.token_out,
        &10_000_000,
        &1,
        &2_000,
    );
    assert_eq!(result, Err(Ok(Error::Paused)));
    s.router.set_paused(&false);
    s.router.swap(
        &s.user,
        &symbol_short!("mock"),
        &s.token_in,
        &s.token_out,
        &10_000_000,
        &1,
        &2_000,
    );
}

#[test]
fn the_fee_is_capped_in_code() {
    let s = setup(30, false);
    assert_eq!(s.router.max_fee_bps(), MAX_FEE_BPS);
    assert_eq!(
        s.router.try_set_fee_bps(&(MAX_FEE_BPS + 1)),
        Err(Ok(Error::FeeTooHigh))
    );
    s.router.set_fee_bps(&MAX_FEE_BPS);
    assert_eq!(s.router.fee_bps(), MAX_FEE_BPS);
}

#[test]
#[should_panic]
fn the_constructor_refuses_a_fee_above_the_cap() {
    let env = Env::default();
    env.register(SwapRouter, (Address::generate(&env), MAX_FEE_BPS + 1));
}

#[test]
fn admin_withdraws_collected_fees() {
    let s = setup(50, false);
    s.router.swap(
        &s.user,
        &symbol_short!("mock"),
        &s.token_in,
        &s.token_out,
        &100_000_000,
        &1,
        &2_000,
    );
    let treasury = Address::generate(&s.env);
    assert_eq!(s.router.fees(&s.token_in), 500_000);
    assert_eq!(
        s.router.try_withdraw_fees(&s.token_in, &treasury, &500_001),
        Err(Ok(Error::InsufficientFees))
    );
    s.router.withdraw_fees(&s.token_in, &treasury, &500_000);
    assert!(s.env.auths().iter().any(|(address, _)| *address == s.admin));
    assert_eq!(balance(&s.env, &s.token_in, &treasury), 500_000);
    assert_eq!(s.router.fees(&s.token_in), 0);
}

#[test]
fn config_changes_need_the_admin() {
    let env = Env::default();
    let admin = Address::generate(&env);
    let router = SwapRouterClient::new(&env, &env.register(SwapRouter, (admin, 10_u32)));
    assert!(router.try_set_fee_bps(&20).is_err());
    assert!(router.try_set_paused(&true).is_err());
    assert!(router.try_set_adapter(&symbol_short!("x"), &None).is_err());
    assert!(router
        .try_withdraw_fees(&Address::generate(&env), &Address::generate(&env), &1)
        .is_err());
    assert_eq!(router.fee_bps(), 10);
}

#[test]
fn admin_handover_takes_two_steps() {
    let s = setup(30, false);
    let next = Address::generate(&s.env);
    s.router.propose_admin(&next);
    assert_eq!(s.router.admin(), s.admin);
    s.router.accept_admin();
    assert_eq!(s.router.admin(), next);
    assert_eq!(s.router.try_accept_admin(), Err(Ok(Error::NoPendingAdmin)));
}
