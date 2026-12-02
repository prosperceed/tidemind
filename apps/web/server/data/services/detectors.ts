import type { GapKind, LiquidityGap, MetricUnit, Severity } from "@tidemind/schemas";
import { round, seededRandom } from "../random";
import type { MarketSnapshot } from "../snapshot";
import { allPoolMetrics } from "./pool-metrics";
import { groupByPair, type PairGroup } from "./pairs";

export const DETECTOR_VERSION = "1.0.0";

/** Thresholds for the classical gap detectors. Changing them changes what users see, so keep them documented. */
export const THRESHOLDS = {
  thinDepthUsd: 10_000,
  criticalDepthUsd: 3_000,
  wideSpreadBps: 60,
  criticalSpreadBps: 150,
  divergenceBps: 30,
  criticalDivergenceBps: 80,
  staleMinutes: 30,
  criticalStaleMinutes: 45,
} as const;

export type Finding = {
  pairId: string;
  kind: GapKind;
  severity: Severity;
  metric: { label: string; value: number; unit: MetricUnit };
  venueIds: string[];
};

function thinDepth(group: PairGroup): Finding | null {
  const depth = group.metrics.reduce((sum, entry) => sum + entry.depthUsd2pct, 0);
  if (depth >= THRESHOLDS.thinDepthUsd) return null;
  return {
    pairId: group.pairId,
    kind: "thin-depth",
    severity: depth < THRESHOLDS.criticalDepthUsd ? "high" : "medium",
    metric: { label: "Depth within 2%", value: round(depth, 0), unit: "usd" },
    venueIds: group.metrics.map((entry) => entry.pool.venueId),
  };
}

function wideSpread(group: PairGroup): Finding | null {
  const best = Math.min(...group.metrics.map((entry) => entry.spreadBps));
  if (best <= THRESHOLDS.wideSpreadBps) return null;
  return {
    pairId: group.pairId,
    kind: "wide-spread",
    severity: best > THRESHOLDS.criticalSpreadBps ? "high" : "medium",
    metric: { label: "Best spread", value: round(best, 1), unit: "bps" },
    venueIds: group.metrics.map((entry) => entry.pool.venueId),
  };
}

function divergence(group: PairGroup): Finding | null {
  if (group.metrics.length < 2) return null;
  const sorted = [...group.metrics].sort((a, b) => a.midPrice - b.midPrice);
  const low = sorted[0];
  const high = sorted.at(-1);
  if (!low || !high) return null;
  const bps = ((high.midPrice - low.midPrice) / ((high.midPrice + low.midPrice) / 2)) * 10_000;
  if (bps <= THRESHOLDS.divergenceBps) return null;
  return {
    pairId: group.pairId,
    kind: "venue-divergence",
    severity: bps > THRESHOLDS.criticalDivergenceBps ? "high" : "medium",
    metric: { label: "Cross-venue price gap", value: round(bps, 1), unit: "bps" },
    venueIds: [low.pool.venueId, high.pool.venueId],
  };
}

function staleQuotes(group: PairGroup): Finding | null {
  const stalest = [...group.metrics].sort((a, b) => b.staleMinutes - a.staleMinutes)[0];
  if (!stalest || stalest.staleMinutes < THRESHOLDS.staleMinutes) return null;
  return {
    pairId: group.pairId,
    kind: "stale-quotes",
    severity: stalest.staleMinutes >= THRESHOLDS.criticalStaleMinutes ? "high" : "medium",
    metric: { label: "Oldest venue update", value: stalest.staleMinutes, unit: "min" },
    venueIds: [stalest.pool.venueId],
  };
}

const SEVERITY_RANK: Record<Severity, number> = { high: 3, medium: 2, low: 1 };

export function runDetectors(snapshot: MarketSnapshot): Finding[] {
  return groupByPair(allPoolMetrics(snapshot))
    .flatMap((group) => [thinDepth(group), wideSpread(group), divergence(group), staleQuotes(group)])
    .filter((finding): finding is Finding => finding !== null)
    .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || a.pairId.localeCompare(b.pairId));
}

export function findingId(finding: Finding): string {
  return `${finding.kind}-${finding.pairId.replace("~", "-")}`;
}

/**
 * Detection time. Live findings are detected now; fixture findings get a
 * stable offset within the last few hours so screenshots stay deterministic.
 */
export function detectedAt(finding: Finding, now: Date, live = false): string {
  if (live) return now.toISOString();
  const minutesAgo = Math.floor(seededRandom(findingId(finding))() * 240) + 3;
  return new Date(now.getTime() - minutesAgo * 60_000).toISOString();
}

export function toLiquidityGap(finding: Finding, now: Date, live = false): LiquidityGap {
  return {
    id: findingId(finding),
    pairId: finding.pairId,
    kind: finding.kind,
    severity: finding.severity,
    metric: finding.metric,
    detectedAt: detectedAt(finding, now, live),
  };
}
