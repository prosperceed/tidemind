import type { PoolSummary } from "@tidemind/schemas";
import { poolDepthUsd, poolMidPrice, poolSpreadBps } from "../pricing/pool";
import { round, seededRandom } from "../random";
import { poolPairId, usdPrice, type MarketSnapshot } from "../snapshot";
import type { PoolState } from "../types";

export type PoolMetrics = {
  pool: PoolState;
  pairId: string;
  midPrice: number;
  depthUsd2pct: number;
  spreadBps: number;
  volume24hUsd: number | null;
  staleMinutes: number;
};

/** Fixture turnover: a stable pseudo-random share of TVL traded per day. */
function syntheticVolume(pool: PoolState): number {
  const random = seededRandom(`volume:${pool.id}`);
  return pool.tvlUsd * (0.04 + random() * 0.5);
}

export function computePoolMetrics(snapshot: MarketSnapshot, pool: PoolState): PoolMetrics {
  const usd = { base: usdPrice(snapshot, pool.base), quote: usdPrice(snapshot, pool.quote) };
  return {
    pool,
    pairId: poolPairId(pool),
    midPrice: poolMidPrice(pool),
    depthUsd2pct: poolDepthUsd(pool, usd),
    spreadBps: poolSpreadBps(pool),
    volume24hUsd: snapshot.adapters.get(pool.venueId)?.mode === "fixture" ? syntheticVolume(pool) : null,
    staleMinutes: Math.max(0, Math.round((snapshot.now.getTime() - pool.updatedAt.getTime()) / 60_000)),
  };
}

export function allPoolMetrics(snapshot: MarketSnapshot): PoolMetrics[] {
  return snapshot.pools.map((pool) => computePoolMetrics(snapshot, pool));
}

export function toPoolSummary(metrics: PoolMetrics): PoolSummary {
  const { pool } = metrics;
  return {
    id: pool.id,
    venueId: pool.venueId,
    pairId: metrics.pairId,
    base: pool.base,
    quote: pool.quote,
    model: pool.model,
    feeBps: pool.feeBps,
    tvlUsd: round(pool.tvlUsd, 0),
    depthUsd2pct: round(metrics.depthUsd2pct, 0),
    spreadBps: round(metrics.spreadBps, 1),
    volume24hUsd: metrics.volume24hUsd === null ? null : round(metrics.volume24hUsd, 0),
    updatedAt: pool.updatedAt.toISOString(),
  };
}
