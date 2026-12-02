import { splitPairId, type PairHealth, type PairHealthStatus } from "@tidemind/schemas";
import { depthHistory } from "../live/depth-history";
import { round, seededRandom } from "../random";
import type { MarketSnapshot } from "../snapshot";
import { allPoolMetrics, type PoolMetrics } from "./pool-metrics";

export type PairGroup = {
  pairId: string;
  metrics: PoolMetrics[];
};

export function groupByPair(metrics: PoolMetrics[]): PairGroup[] {
  const groups = new Map<string, PoolMetrics[]>();
  for (const entry of metrics) {
    const list = groups.get(entry.pairId) ?? [];
    list.push(entry);
    groups.set(entry.pairId, list);
  }
  return [...groups].map(([pairId, list]) => ({ pairId, metrics: list }));
}

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));

/**
 * Deterministic health score, 0 to 100. Weighted blend of depth within 2%
 * (log scale over $1 to $10M), best spread (0 bps = 100, 200 bps = 0)
 * and venue count (4 or more = 100). Documented in docs/architecture.md.
 */
export function healthScore(depthUsd: number, spreadBps: number, venueCount: number): number {
  const depthScore = clamp((Math.log10(Math.max(depthUsd, 1)) / 7) * 100);
  const spreadScore = clamp(100 - spreadBps / 2);
  const venueScore = clamp((Math.min(venueCount, 4) / 4) * 100);
  return round(depthScore * 0.5 + spreadScore * 0.3 + venueScore * 0.2, 1);
}

export function healthStatus(score: number): PairHealthStatus {
  if (score >= 70) return "healthy";
  if (score >= 50) return "thin";
  return "critical";
}

function depthTrend(pairId: string, current: number): number[] {
  const random = seededRandom(`trend:${pairId}`);
  const drift = (random() - 0.5) * 0.5;
  const points: number[] = [];
  let value = current * (1 - drift);
  for (let i = 0; i < 23; i += 1) {
    points.push(Math.max(0, round(value, 0)));
    value = value * (1 + (random() - 0.5) * 0.08) + (current - value) * 0.08;
  }
  points.push(round(current, 0));
  return points;
}

/** Fixture trend: a seeded walk ending at today's depth. Never used for live data. */
function syntheticTrend(pairId: string, depth: number): number[] {
  return depthTrend(pairId, depth);
}

/** Live trend: the real samples collected so far, recording the current one first. */
function liveTrend(pairId: string, depth: number, now: number): number[] {
  depthHistory.record(pairId, depth, now);
  return depthHistory.series(pairId).map((sample) => round(sample.depthUsd, 0));
}

export function toPairHealth(group: PairGroup, snapshot: MarketSnapshot): PairHealth {
  const { base, quote } = splitPairId(group.pairId);
  const depth = group.metrics.reduce((sum, entry) => sum + entry.depthUsd2pct, 0);
  const spread = Math.min(...group.metrics.map((entry) => entry.spreadBps));
  const venues = new Set(group.metrics.map((entry) => entry.pool.venueId));
  const score = healthScore(depth, spread, venues.size);
  const byVenue = new Map<string, number>();
  for (const entry of group.metrics) {
    byVenue.set(entry.pool.venueId, (byVenue.get(entry.pool.venueId) ?? 0) + entry.depthUsd2pct);
  }

  return {
    pairId: group.pairId,
    base,
    quote,
    venueCount: venues.size,
    depthUsd2pct: round(depth, 0),
    depthByVenue: [...byVenue]
      .map(([venueId, depthUsd]) => ({ venueId, depthUsd: round(depthUsd, 0) }))
      .sort((a, b) => b.depthUsd - a.depthUsd),
    spreadBps: round(spread, 1),
    volume24hUsd: pairVolume(group, snapshot),
    healthScore: score,
    status: healthStatus(score),
    depthTrend:
      snapshot.context.source === "live" ? liveTrend(group.pairId, depth, snapshot.now.getTime()) : syntheticTrend(group.pairId, depth),
  };
}

function pairVolume(group: PairGroup, snapshot: MarketSnapshot): number | null {
  if (snapshot.pairVolumes) {
    const volume = snapshot.pairVolumes.get(group.pairId);
    return volume === undefined ? null : round(volume, 0);
  }
  if (group.metrics.some((entry) => entry.volume24hUsd === null)) return null;
  return round(group.metrics.reduce((sum, entry) => sum + (entry.volume24hUsd ?? 0), 0), 0);
}

export function listPairHealth(snapshot: MarketSnapshot): PairHealth[] {
  return groupByPair(allPoolMetrics(snapshot))
    .map((group) => toPairHealth(group, snapshot))
    .sort((a, b) => b.depthUsd2pct - a.depthUsd2pct);
}
