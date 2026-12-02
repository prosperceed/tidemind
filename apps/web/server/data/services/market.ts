import type {
  Alert,
  MarketOverview,
  PairDepth,
  PoolList,
  PoolsQuery,
  Venue,
  VenueList,
} from "@tidemind/schemas";
import { splitPairId } from "@tidemind/schemas";
import { VENUE_INFO } from "@tidemind/fixtures";
import { poolDepthSides } from "../pricing/pool";
import { round } from "../random";
import { assetCode, usdPrice, type MarketSnapshot } from "../snapshot";
import { detectedAt, findingId, runDetectors, toLiquidityGap, type Finding } from "./detectors";
import { allPoolMetrics, toPoolSummary } from "./pool-metrics";
import { listPairHealth } from "./pairs";

export function listVenues(snapshot: MarketSnapshot): VenueList {
  const metrics = allPoolMetrics(snapshot);
  const items: Venue[] = [...snapshot.adapters.values()].map((adapter) => {
    const pools = metrics.filter((entry) => entry.pool.venueId === adapter.venue.id);
    return {
      id: adapter.venue.id,
      name: adapter.venue.name,
      kind: adapter.venue.kind,
      models: [...adapter.venue.models],
      status: snapshot.statuses.get(adapter.venue.id) ?? "offline",
      docsUrl: adapter.venue.docsUrl,
      adapter: { id: adapter.id, mode: adapter.mode },
      poolCount: pools.length,
      tvlUsd: round(pools.reduce((sum, entry) => sum + entry.pool.tvlUsd, 0), 0),
      volume24hUsd: pools.some((entry) => entry.volume24hUsd === null)
        ? null
        : round(pools.reduce((sum, entry) => sum + (entry.volume24hUsd ?? 0), 0), 0),
    };
  });
  const planned = snapshot.context.plannedVenues.flatMap((id) => {
    const info = VENUE_INFO[id as keyof typeof VENUE_INFO];
    return info ? [{ id: info.id, name: info.name, docsUrl: info.docsUrl }] : [];
  });
  return { items, planned };
}

export function listPools(snapshot: MarketSnapshot, query: PoolsQuery): PoolList {
  const needle = query.q?.toLowerCase();
  const filtered = allPoolMetrics(snapshot)
    .filter((entry) => !query.venue || entry.pool.venueId === query.venue)
    .filter((entry) => !query.kind || snapshot.adapters.get(entry.pool.venueId)?.venue.kind === query.kind)
    .filter((entry) => {
      if (!needle) return true;
      const haystack = [entry.pool.base, entry.pool.quote, assetCode(snapshot, entry.pool.base), assetCode(snapshot, entry.pool.quote)]
        .join(" ")
        .toLowerCase();
      return needle.split(/[\s/~-]+/).filter(Boolean).every((part) => haystack.includes(part));
    })
    .map(toPoolSummary);

  const direction = query.order === "asc" ? 1 : -1;
  const value = (pool: (typeof filtered)[number]) => pool[query.sort] ?? Number.NEGATIVE_INFINITY;
  filtered.sort((a, b) => (value(a) - value(b)) * direction || a.id.localeCompare(b.id));
  return { items: filtered, total: filtered.length };
}

function alertTitle(finding: Finding, snapshot: MarketSnapshot): string {
  const { base, quote } = splitPairId(finding.pairId);
  const pair = `${assetCode(snapshot, base)}/${assetCode(snapshot, quote)}`;
  switch (finding.kind) {
    case "thin-depth":
      return `${pair} depth within 2% is under $${Math.round(finding.metric.value).toLocaleString("en-US")}`;
    case "wide-spread":
      return `${pair} best spread widened to ${finding.metric.value} bps`;
    case "venue-divergence":
      return `${pair} prices diverge ${finding.metric.value} bps between ${finding.venueIds.join(" and ")}`;
    case "stale-quotes":
      return `${pair} on ${finding.venueIds[0]} has not updated for ${finding.metric.value} min`;
  }
}

export function getOverview(snapshot: MarketSnapshot): MarketOverview {
  const pairs = listPairHealth(snapshot);
  const findings = runDetectors(snapshot);
  const spreads = pairs.map((pair) => pair.spreadBps).sort((a, b) => a - b);
  const median = spreads.length ? (spreads[Math.floor((spreads.length - 1) / 2)] ?? 0) : 0;

  const venueAlerts: Alert[] = [...snapshot.statuses]
    .filter(([, status]) => status !== "active")
    .map(([venueId, status]) => ({
      id: `venue-${venueId}-${status}`,
      kind: "venue",
      severity: status === "offline" ? "high" : "medium",
      title: `${snapshot.adapters.get(venueId)?.venue.name ?? venueId} adapter is ${status}`,
      pairId: null,
      venueId,
      detectedAt: new Date(snapshot.now.getTime() - (snapshot.context.source === "live" ? 0 : 18 * 60_000)).toISOString(),
    }));

  const gapAlerts: Alert[] = findings.slice(0, 6).map((finding) => ({
    id: findingId(finding),
    kind: finding.kind === "venue-divergence" || finding.kind === "stale-quotes" ? "anomaly" : "gap",
    severity: finding.severity,
    title: alertTitle(finding, snapshot),
    pairId: finding.pairId,
    venueId: finding.venueIds.length === 1 ? (finding.venueIds[0] ?? null) : null,
    detectedAt: detectedAt(finding, snapshot.now, snapshot.context.source === "live"),
  }));

  return {
    totals: {
      trackedPairs: pairs.length,
      venues: snapshot.adapters.size,
      depthUsd2pct: round(pairs.reduce((sum, pair) => sum + pair.depthUsd2pct, 0), 0),
      medianSpreadBps: median,
      thinPairs: pairs.filter((pair) => pair.status !== "healthy").length,
    },
    healthDistribution: {
      healthy: pairs.filter((pair) => pair.status === "healthy").length,
      thin: pairs.filter((pair) => pair.status === "thin").length,
      critical: pairs.filter((pair) => pair.status === "critical").length,
    },
    pairs,
    topGaps: findings.slice(0, 5).map((finding) => toLiquidityGap(finding, snapshot.now, snapshot.context.source === "live")),
    recentAlerts: [...venueAlerts, ...gapAlerts]
      .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt))
      .slice(0, 8),
  };
}

const DEPTH_OFFSETS_BPS = [10, 25, 50, 75, 100, 150, 200, 300, 400, 500];

export function getPairDepth(snapshot: MarketSnapshot, pairId: string): PairDepth | null {
  const pools = snapshot.pools.filter((pool) => `${pool.base}~${pool.quote}` === pairId);
  if (pools.length === 0) return null;
  const { base, quote } = splitPairId(pairId);
  const usd = { base: usdPrice(snapshot, base), quote: usdPrice(snapshot, quote) };
  const mid = usd.base / usd.quote;

  const levels = DEPTH_OFFSETS_BPS.map((offset) => {
    const sides = pools.map((pool) => poolDepthSides(pool, usd, offset / 10_000));
    return {
      offset,
      bidUsd: sides.reduce((sum, side) => sum + side.bidUsd, 0),
      askUsd: sides.reduce((sum, side) => sum + side.askUsd, 0),
    };
  });

  const byVenue = new Map<string, number>();
  for (const pool of pools) {
    const sides = poolDepthSides(pool, usd, 0.02);
    byVenue.set(pool.venueId, (byVenue.get(pool.venueId) ?? 0) + sides.bidUsd + sides.askUsd);
  }

  return {
    pairId,
    midPrice: mid,
    bids: levels.map((level) => ({
      offsetBps: -level.offset,
      price: mid * (1 - level.offset / 10_000),
      cumulativeUsd: round(level.bidUsd, 0),
    })),
    asks: levels.map((level) => ({
      offsetBps: level.offset,
      price: mid * (1 + level.offset / 10_000),
      cumulativeUsd: round(level.askUsd, 0),
    })),
    byVenue: [...byVenue]
      .map(([venueId, depthUsd]) => ({ venueId, depthUsd: round(depthUsd, 0) }))
      .sort((a, b) => b.depthUsd - a.depthUsd),
  };
}
