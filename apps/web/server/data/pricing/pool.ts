import type { AssetId } from "@tidemind/schemas";
import type { PoolState } from "../types";
import { constantProductOut, orderbookOut, stableOut, weightedOut, type BookLevel, type SwapResult } from "./amm";

function sides(pool: PoolState, assetIn: AssetId): "base-in" | "quote-in" {
  if (assetIn === pool.base) return "base-in";
  if (assetIn === pool.quote) return "quote-in";
  throw new Error(`Asset ${assetIn} is not in pool ${pool.id}`);
}

/** Converts asks (quote per base, base amount) into levels that take quote in and give base out. */
function asksAsQuoteIn(asks: BookLevel[]): BookLevel[] {
  return asks.map((level) => ({ price: 1 / level.price, amount: level.amount * level.price }));
}

export function quotePool(pool: PoolState, assetIn: AssetId, amountIn: number): SwapResult {
  const direction = sides(pool, assetIn);
  const baseIn = direction === "base-in";

  switch (pool.model) {
    case "orderbook": {
      const result = baseIn ? orderbookOut(pool.bids, amountIn) : orderbookOut(asksAsQuoteIn(pool.asks), amountIn);
      return { amountOut: result.amountOut, feePaid: 0, idealOut: amountIn * (result.idealOut / Math.max(result.filled, 1e-18)) };
    }
    case "constant-product": {
      const [rin, rout] = baseIn ? [pool.reserves.base, pool.reserves.quote] : [pool.reserves.quote, pool.reserves.base];
      return constantProductOut(rin, rout, amountIn, pool.feeBps);
    }
    case "stable": {
      return baseIn
        ? stableOut(pool.reserves.base, pool.reserves.quote, amountIn, pool.feeBps, pool.amp, pool.rates.base, pool.rates.quote)
        : stableOut(pool.reserves.quote, pool.reserves.base, amountIn, pool.feeBps, pool.amp, pool.rates.quote, pool.rates.base);
    }
    case "weighted": {
      return baseIn
        ? weightedOut(pool.reserves.base, pool.weights.base, pool.reserves.quote, pool.weights.quote, amountIn, pool.feeBps)
        : weightedOut(pool.reserves.quote, pool.weights.quote, pool.reserves.base, pool.weights.base, amountIn, pool.feeBps);
    }
  }
}

/** Mid price of the pool in quote per base. */
export function poolMidPrice(pool: PoolState): number {
  switch (pool.model) {
    case "orderbook": {
      const bid = pool.bids[0]?.price ?? 0;
      const ask = pool.asks[0]?.price ?? bid;
      return (bid + ask) / 2;
    }
    case "constant-product":
      return pool.reserves.quote / pool.reserves.base;
    case "stable":
      return pool.rates.base / pool.rates.quote;
    case "weighted":
      return pool.reserves.quote / pool.weights.quote / (pool.reserves.base / pool.weights.base);
  }
}

/** Effective spread in bps. Orderbooks use the top of book; AMMs use the round-trip fee. */
export function poolSpreadBps(pool: PoolState): number {
  if (pool.model === "orderbook") {
    const bid = pool.bids[0]?.price;
    const ask = pool.asks[0]?.price;
    if (!bid || !ask) return 10_000;
    return ((ask - bid) / ((ask + bid) / 2)) * 10_000;
  }
  return pool.feeBps * 2;
}

/**
 * USD depth within `pct` of mid on each side: the input needed to push the
 * execution price that far, found by bisection so it works for every model.
 * `bidUsd` is base sold into the pool, `askUsd` is quote spent buying base.
 */
export function poolDepthSides(
  pool: PoolState,
  usd: { base: number; quote: number },
  pct = 0.02,
): { bidUsd: number; askUsd: number } {
  const mid = poolMidPrice(pool);
  const sellBase = depthOneSide(pool, pool.base, (out, input) => out / input >= mid * (1 - pct), pool.tvlUsd / usd.base);
  const buyBase = depthOneSide(pool, pool.quote, (out, input) => input / out <= mid * (1 + pct), pool.tvlUsd / usd.quote);
  return { bidUsd: sellBase * usd.base, askUsd: buyBase * usd.quote };
}

export function poolDepthUsd(pool: PoolState, usd: { base: number; quote: number }, pct = 0.02): number {
  const sides = poolDepthSides(pool, usd, pct);
  return sides.bidUsd + sides.askUsd;
}

function depthOneSide(
  pool: PoolState,
  assetIn: AssetId,
  withinBand: (out: number, input: number) => boolean,
  upperBound: number,
): number {
  let lo = 0;
  let hi = upperBound;
  for (let i = 0; i < 48; i += 1) {
    const mid = (lo + hi) / 2;
    if (mid <= 0) break;
    const result = quotePool(pool, assetIn, mid);
    const ok = result.amountOut > 0 && withinBand(result.amountOut + feeInOutputTerms(result, mid), mid);
    if (ok) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Depth is about liquidity, not fees, so measure price movement before the fee. */
function feeInOutputTerms(result: SwapResult, amountIn: number): number {
  if (result.feePaid === 0 || amountIn === result.feePaid) return 0;
  return (result.amountOut * result.feePaid) / (amountIn - result.feePaid);
}
