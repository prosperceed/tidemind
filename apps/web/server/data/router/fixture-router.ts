import type { AssetId, FeeLine, Hop, RouteCandidate, RouteQuote, RouteQuoteRequest, RouteWarning } from "@tidemind/schemas";
import { hashString, round, toDecimalString } from "../random";
import { usdPrice, type MarketSnapshot } from "../snapshot";
import type { PoolState } from "../types";

type Step = { pool: PoolState; assetIn: AssetId; assetOut: AssetId };
type Path = Step[];

type EvaluatedHop = Step & { amountIn: number; amountOut: number; feePaid: number; impact: number };
type EvaluatedLeg = { path: Path; share: number; amountIn: number; amountOut: number; idealOut: number; hops: EvaluatedHop[] };
type Candidate = { legs: EvaluatedLeg[]; amountOut: number };

const MAX_PATHS = 200;
const SPLIT_CANDIDATES = 6;
const SPLIT_STEPS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const MAX_ROUTES = 5;
const QUOTE_TTL_MS = 30_000;
const STALE_MINUTES = 30;
const THIN_POOL_USD = 25_000;
const HIGH_IMPACT_BPS = 100;
const CONCENTRATION_USD = 25_000;

function otherAsset(pool: PoolState, asset: AssetId): AssetId {
  return pool.base === asset ? pool.quote : pool.base;
}

/** All simple paths from `from` to `to` up to `maxHops`, one pool per hop. */
export function enumeratePaths(pools: PoolState[], from: AssetId, to: AssetId, maxHops: number): Path[] {
  const byAsset = new Map<AssetId, PoolState[]>();
  for (const pool of pools) {
    for (const asset of [pool.base, pool.quote]) {
      byAsset.set(asset, [...(byAsset.get(asset) ?? []), pool]);
    }
  }

  const paths: Path[] = [];
  const walk = (asset: AssetId, visited: Set<AssetId>, path: Path) => {
    if (paths.length >= MAX_PATHS) return;
    if (asset === to && path.length > 0) {
      paths.push(path);
      return;
    }
    if (path.length >= maxHops) return;
    for (const pool of byAsset.get(asset) ?? []) {
      const next = otherAsset(pool, asset);
      if (visited.has(next)) continue;
      walk(next, new Set([...visited, next]), [...path, { pool, assetIn: asset, assetOut: next }]);
    }
  };
  walk(from, new Set([from]), []);
  return paths;
}

function evaluateLeg(snapshot: MarketSnapshot, path: Path, amountIn: number, share: number): EvaluatedLeg {
  let amount = amountIn;
  let idealRatio = 1;
  const hops: EvaluatedHop[] = [];
  for (const step of path) {
    const adapter = snapshot.adapters.get(step.pool.venueId);
    if (!adapter) throw new Error(`No adapter for venue ${step.pool.venueId}`);
    const result = adapter.quote(step.pool, step.assetIn, amount);
    idealRatio *= amount > 0 ? result.idealOut / amount : 0;
    hops.push({
      ...step,
      amountIn: amount,
      amountOut: result.amountOut,
      feePaid: result.feePaid,
      impact: result.idealOut > 0 ? Math.max(0, 1 - result.amountOut / result.idealOut) : 1,
    });
    amount = result.amountOut;
  }
  return { path, share, amountIn, amountOut: amount, idealOut: amountIn * idealRatio, hops };
}

function poolKeys(path: Path): Set<string> {
  return new Set(path.map((step) => step.pool.id));
}

function disjoint(a: Path, b: Path): boolean {
  const keys = poolKeys(a);
  return b.every((step) => !keys.has(step.pool.id));
}

function bestSplit(snapshot: MarketSnapshot, singles: EvaluatedLeg[], amountIn: number): Candidate | null {
  const top = singles.slice(0, SPLIT_CANDIDATES);
  let best: Candidate | null = null;
  for (let i = 0; i < top.length; i += 1) {
    for (let j = i + 1; j < top.length; j += 1) {
      const a = top[i];
      const b = top[j];
      if (!a || !b || !disjoint(a.path, b.path)) continue;
      for (const share of SPLIT_STEPS) {
        const legA = evaluateLeg(snapshot, a.path, amountIn * share, share);
        const legB = evaluateLeg(snapshot, b.path, amountIn * (1 - share), 1 - share);
        const out = legA.amountOut + legB.amountOut;
        if (!best || out > best.amountOut) best = { legs: [legA, legB], amountOut: out };
      }
    }
  }
  return best;
}

function signature(candidate: Candidate): string {
  return candidate.legs
    .map((leg) => `${round(leg.share, 2)}:${leg.path.map((step) => step.pool.id).join(">")}`)
    .join("|");
}

function toHop(hop: EvaluatedHop): Hop {
  return {
    venueId: hop.pool.venueId,
    poolId: hop.pool.id,
    assetIn: hop.assetIn,
    assetOut: hop.assetOut,
    amountIn: toDecimalString(hop.amountIn),
    amountOut: toDecimalString(hop.amountOut),
    feeBps: hop.pool.feeBps,
    priceImpactBps: round(hop.impact * 10_000, 2),
  };
}

function feeLines(candidate: Candidate): { lines: FeeLine[]; totalInInput: number } {
  const byVenue = new Map<string, { feeBps: number; amount: number }>();
  let total = 0;
  for (const leg of candidate.legs) {
    for (const hop of leg.hops) {
      const inInputUnits = hop.amountIn > 0 ? hop.feePaid * (leg.amountIn / hop.amountIn) : 0;
      total += inInputUnits;
      const entry = byVenue.get(hop.pool.venueId) ?? { feeBps: hop.pool.feeBps, amount: 0 };
      entry.amount += inInputUnits;
      entry.feeBps = Math.max(entry.feeBps, hop.pool.feeBps);
      byVenue.set(hop.pool.venueId, entry);
    }
  }
  return {
    totalInInput: total,
    lines: [...byVenue].map(([venueId, entry]) => ({
      venueId,
      feeBps: entry.feeBps,
      amountIn: toDecimalString(entry.amount),
    })),
  };
}

function warningsFor(snapshot: MarketSnapshot, candidate: Candidate, impactBps: number, amountInUsd: number, venues: string[]): RouteWarning[] {
  const pools = candidate.legs.flatMap((leg) => leg.hops.map((hop) => hop.pool));
  const warnings: RouteWarning[] = [];
  if (impactBps > HIGH_IMPACT_BPS) warnings.push("high-price-impact");
  if (pools.some((pool) => pool.tvlUsd < THIN_POOL_USD)) warnings.push("thin-pool");
  if (pools.some((pool) => snapshot.now.getTime() - pool.updatedAt.getTime() > STALE_MINUTES * 60_000)) {
    warnings.push("stale-data");
  }
  if (venues.length === 1 && amountInUsd > CONCENTRATION_USD) warnings.push("single-venue-concentration");
  return warnings;
}

function toCandidate(
  snapshot: MarketSnapshot,
  candidate: Candidate,
  rank: number,
  bestOut: number,
  request: RouteQuoteRequest,
  amountIn: number,
): RouteCandidate {
  const idealOut = candidate.legs.reduce((sum, leg) => sum + leg.idealOut, 0);
  const impactBps = idealOut > 0 ? Math.max(0, (1 - candidate.amountOut / idealOut) * 10_000) : 10_000;
  const fees = feeLines(candidate);
  const venues = [...new Set(candidate.legs.flatMap((leg) => leg.hops.map((hop) => hop.pool.venueId)))];
  const amountInUsd = amountIn * usdPrice(snapshot, request.from);

  return {
    id: `route-${hashString(signature(candidate)).toString(36)}`,
    rank,
    legs: candidate.legs.map((leg) => ({
      share: round(leg.share, 4),
      amountIn: toDecimalString(leg.amountIn),
      amountOut: toDecimalString(leg.amountOut),
      hops: leg.hops.map(toHop),
    })),
    amountIn: toDecimalString(amountIn),
    amountOut: toDecimalString(candidate.amountOut),
    minAmountOut: toDecimalString(candidate.amountOut * (1 - request.slippageBps / 10_000)),
    effectivePrice: candidate.amountOut / amountIn,
    priceImpactBps: round(impactBps, 2),
    feeBps: round((fees.totalInInput / amountIn) * 10_000, 2),
    fees: fees.lines,
    venues,
    hopCount: Math.max(...candidate.legs.map((leg) => leg.hops.length)),
    isSplit: candidate.legs.length > 1,
    shortfallBps: round(Math.max(0, (1 - candidate.amountOut / bestOut) * 10_000), 2),
    warnings: warningsFor(snapshot, candidate, impactBps, amountInUsd, venues),
  };
}

/**
 * Fixture-grade router: enumerates paths up to `maxHops`, prices each with
 * the venue adapters, then tries two-way splits across disjoint paths. The
 * Phase 3 engine replaces this with an optimizer in packages/engine.
 */
export function quoteRoutes(snapshot: MarketSnapshot, request: RouteQuoteRequest): RouteQuote {
  const amountIn = Number(request.amount);
  const pools = snapshot.pools.filter((pool) => !request.venues || request.venues.includes(pool.venueId));
  const paths = enumeratePaths(pools, request.from, request.to, Math.min(request.maxHops, 3));

  const singles = paths
    .map((path) => evaluateLeg(snapshot, path, amountIn, 1))
    .filter((leg) => leg.amountOut > 0)
    .sort((a, b) => b.amountOut - a.amountOut);

  const candidates: Candidate[] = singles.map((leg) => ({ legs: [leg], amountOut: leg.amountOut }));
  const split = bestSplit(snapshot, singles, amountIn);
  const bestSingle = singles[0]?.amountOut ?? 0;
  if (split && split.amountOut > bestSingle * 1.00005) candidates.push(split);

  const seen = new Set<string>();
  const ranked = candidates
    .sort((a, b) => b.amountOut - a.amountOut)
    .filter((candidate) => {
      const key = signature(candidate);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_ROUTES);

  const bestOut = ranked[0]?.amountOut ?? 0;
  const routes = ranked.map((candidate, index) => toCandidate(snapshot, candidate, index + 1, bestOut, request, amountIn));

  return {
    request: {
      from: request.from,
      to: request.to,
      amount: request.amount,
      mode: request.mode,
      maxHops: request.maxHops,
      slippageBps: request.slippageBps,
    },
    midPrice: usdPrice(snapshot, request.from) / usdPrice(snapshot, request.to),
    routes,
    bestRouteId: routes[0]?.id ?? null,
    quotedAt: snapshot.now.toISOString(),
    expiresAt: new Date(snapshot.now.getTime() + QUOTE_TTL_MS).toISOString(),
  };
}
