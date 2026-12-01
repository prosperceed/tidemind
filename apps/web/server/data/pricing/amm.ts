/**
 * Pure swap math for the pool models Tidemind supports. Amounts are plain
 * numbers in whole asset units. Good enough for analytics and fixtures; the
 * Phase 3 engine moves this into packages/engine with fixed-point arithmetic.
 */

export type SwapResult = {
  amountOut: number;
  feePaid: number;
  /** Output at the pre-trade spot price, after fees and with no impact. */
  idealOut: number;
};

function feeFraction(feeBps: number): number {
  return feeBps / 10_000;
}

/** Constant product (x * y = k) with the fee taken from the input. */
export function constantProductOut(reserveIn: number, reserveOut: number, amountIn: number, feeBps: number): SwapResult {
  if (amountIn <= 0 || reserveIn <= 0 || reserveOut <= 0) return { amountOut: 0, feePaid: 0, idealOut: 0 };
  const feePaid = amountIn * feeFraction(feeBps);
  const net = amountIn - feePaid;
  const amountOut = (reserveOut * net) / (reserveIn + net);
  return { amountOut, feePaid, idealOut: (net * reserveOut) / reserveIn };
}

/** Balancer-style weighted pool. */
export function weightedOut(
  reserveIn: number,
  weightIn: number,
  reserveOut: number,
  weightOut: number,
  amountIn: number,
  feeBps: number,
): SwapResult {
  if (amountIn <= 0 || reserveIn <= 0 || reserveOut <= 0) return { amountOut: 0, feePaid: 0, idealOut: 0 };
  const feePaid = amountIn * feeFraction(feeBps);
  const net = amountIn - feePaid;
  const amountOut = reserveOut * (1 - (reserveIn / (reserveIn + net)) ** (weightIn / weightOut));
  const spot = reserveOut / weightOut / (reserveIn / weightIn);
  return { amountOut, feePaid, idealOut: net * spot };
}

const STABLE_ITERATIONS = 64;

/** StableSwap invariant D for two coins in normalized units. */
export function stableInvariant(x: number, y: number, amp: number): number {
  const sum = x + y;
  if (sum === 0) return 0;
  const ann = amp * 4;
  let d = sum;
  for (let i = 0; i < STABLE_ITERATIONS; i += 1) {
    const dp = (d * d * d) / (4 * x * y);
    const next = ((ann * sum + 2 * dp) * d) / ((ann - 1) * d + 3 * dp);
    if (Math.abs(next - d) <= 1e-12 * d) return next;
    d = next;
  }
  return d;
}

/** Solves for the other balance given one balance and D. */
export function stableOtherBalance(x: number, d: number, amp: number): number {
  const ann = amp * 4;
  const c = (d * d * d) / (4 * x * ann);
  const b = x + d / ann;
  let y = d;
  for (let i = 0; i < STABLE_ITERATIONS; i += 1) {
    const next = (y * y + c) / (2 * y + b - d);
    if (Math.abs(next - y) <= 1e-12 * y) return next;
    y = next;
  }
  return y;
}

/**
 * StableSwap for two assets. Balances are normalized by `rateIn` / `rateOut`
 * (USD per unit), so pegged pairs that are not 1:1 still price correctly.
 */
export function stableOut(
  reserveIn: number,
  reserveOut: number,
  amountIn: number,
  feeBps: number,
  amp: number,
  rateIn: number,
  rateOut: number,
): SwapResult {
  if (amountIn <= 0 || reserveIn <= 0 || reserveOut <= 0) return { amountOut: 0, feePaid: 0, idealOut: 0 };
  const feePaid = amountIn * feeFraction(feeBps);
  const net = amountIn - feePaid;
  const x = reserveIn * rateIn;
  const y = reserveOut * rateOut;
  const d = stableInvariant(x, y, amp);
  const newY = stableOtherBalance(x + net * rateIn, d, amp);
  const amountOut = Math.max(0, (y - newY) / rateOut);

  const probe = Math.min(x, y) * 1e-9;
  const probeOut = (y - stableOtherBalance(x + probe, d, amp)) / rateOut;
  const spot = probeOut / (probe / rateIn);
  return { amountOut, feePaid, idealOut: net * spot };
}

export type BookLevel = { price: number; amount: number };

/**
 * Walks orderbook levels. `levels` are offers that take `amountIn` of the
 * input asset: price is output per unit of input, amount is input capacity.
 */
export function orderbookOut(levels: BookLevel[], amountIn: number): SwapResult & { filled: number } {
  let remaining = amountIn;
  let amountOut = 0;
  for (const level of levels) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, level.amount);
    amountOut += take * level.price;
    remaining -= take;
  }
  const best = levels[0]?.price ?? 0;
  return { amountOut, feePaid: 0, idealOut: (amountIn - remaining) * best, filled: amountIn - remaining };
}
