//! Checked integer math for Tidemind contracts.
//!
//! Amounts and prices use Stellar's 7-decimal fixed point (`SCALE`). Every
//! function returns `None` instead of overflowing or dividing by zero, so a
//! contract can turn bad input into a typed error rather than a panic.

#![no_std]

/// Basis points in one whole: 10_000 bps = 100%.
pub const BPS: i128 = 10_000;

/// Fixed-point scale for prices and amounts: 7 decimals, as on Stellar.
pub const SCALE: i128 = 10_000_000;

/// `a * b / d`, rounded toward zero, with overflow and zero-division checks.
pub fn mul_div(a: i128, b: i128, d: i128) -> Option<i128> {
    if d == 0 {
        return None;
    }
    a.checked_mul(b)?.checked_div(d)
}

/// The amount left after giving up `bps` of it, rounded down.
/// Used for minimum-received: `min_out = apply_bps_down(expected, slippage_bps)`.
pub fn apply_bps_down(amount: i128, bps: u32) -> Option<i128> {
    let bps = i128::from(bps);
    if amount < 0 || bps > BPS {
        return None;
    }
    mul_div(amount, BPS - bps, BPS)
}

/// Spread between a bid and an ask in bps of their midpoint, rounded up so a
/// spread is never reported tighter than it is. `None` if the quote is crossed
/// or either side is not positive.
pub fn spread_bps(bid: i128, ask: i128) -> Option<u32> {
    if bid <= 0 || ask <= bid {
        return None;
    }
    let numerator = (ask - bid).checked_mul(2)?.checked_mul(BPS)?;
    let denominator = ask.checked_add(bid)?;
    let rounded_up = numerator
        .checked_add(denominator - 1)?
        .checked_div(denominator)?;
    u32::try_from(rounded_up).ok()
}

/// Output of a constant product (x * y = k) swap with the fee taken from the
/// input, rounded down in the pool's favour.
pub fn constant_product_out(
    reserve_in: i128,
    reserve_out: i128,
    amount_in: i128,
    fee_bps: u32,
) -> Option<i128> {
    if reserve_in <= 0 || reserve_out <= 0 || amount_in <= 0 || i128::from(fee_bps) >= BPS {
        return None;
    }
    let net_in = mul_div(amount_in, BPS - i128::from(fee_bps), BPS)?;
    let numerator = reserve_out.checked_mul(net_in)?;
    let denominator = reserve_in.checked_add(net_in)?;
    numerator.checked_div(denominator)
}

/// How far `actual` falls short of `expected`, in bps of `expected`, rounded
/// up. Zero when `actual` meets or beats `expected`.
pub fn shortfall_bps(expected: i128, actual: i128) -> Option<u32> {
    if expected <= 0 || actual < 0 {
        return None;
    }
    if actual >= expected {
        return Some(0);
    }
    let numerator = (expected - actual).checked_mul(BPS)?;
    let rounded_up = numerator.checked_add(expected - 1)?.checked_div(expected)?;
    u32::try_from(rounded_up).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mul_div_rounds_toward_zero_and_rejects_bad_input() {
        assert_eq!(mul_div(10, 3, 4), Some(7));
        assert_eq!(mul_div(1, 1, 0), None);
        assert_eq!(mul_div(i128::MAX, 2, 1), None);
    }

    #[test]
    fn apply_bps_down_computes_minimum_received() {
        assert_eq!(apply_bps_down(1_000_000, 50), Some(995_000));
        assert_eq!(apply_bps_down(999, 1), Some(998));
        assert_eq!(apply_bps_down(100, 0), Some(100));
        assert_eq!(apply_bps_down(100, 10_000), Some(0));
        assert_eq!(apply_bps_down(100, 10_001), None);
        assert_eq!(apply_bps_down(-1, 10), None);
    }

    #[test]
    fn spread_bps_measures_against_mid_and_rounds_up() {
        // bid 0.99, ask 1.01 around a 1.00 mid is 200 bps.
        assert_eq!(spread_bps(9_900_000, 10_100_000), Some(200));
        // A spread just above 1 bps reports as 2, never tighter than it is.
        assert_eq!(spread_bps(10_000_000, 10_001_100), Some(2));
        assert_eq!(spread_bps(10, 10), None);
        assert_eq!(spread_bps(11, 10), None);
        assert_eq!(spread_bps(0, 10), None);
    }

    #[test]
    fn constant_product_out_matches_x_times_y() {
        // 1_000 in, 30 bps fee, 1M/1M reserves: net 997, out = 1M * 997 / (1M + 997).
        let out = constant_product_out(1_000_000, 1_000_000, 1_000, 30).unwrap();
        assert_eq!(out, 1_000_000 * 997 / 1_000_997);
        assert_eq!(constant_product_out(0, 1_000, 1, 30), None);
        assert_eq!(constant_product_out(1_000, 1_000, 1, 10_000), None);
    }

    #[test]
    fn constant_product_never_drains_the_pool() {
        let out = constant_product_out(1_000_000, 1_000_000, 1_000_000_000_000, 30).unwrap();
        assert!(out < 1_000_000);
    }

    #[test]
    fn shortfall_bps_is_zero_when_met() {
        assert_eq!(shortfall_bps(1_000, 1_000), Some(0));
        assert_eq!(shortfall_bps(1_000, 1_200), Some(0));
        assert_eq!(shortfall_bps(10_000, 9_950), Some(50));
        assert_eq!(shortfall_bps(10_000, 9_999), Some(1));
        assert_eq!(shortfall_bps(0, 1), None);
    }
}
