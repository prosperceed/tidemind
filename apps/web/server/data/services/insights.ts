import { splitPairId, type Insight, type InsightKind, type InsightList, type InsightsQuery } from "@tidemind/schemas";
import { round } from "../random";
import { assetCode, type MarketSnapshot } from "../snapshot";
import { DETECTOR_VERSION, THRESHOLDS, detectedAt, findingId, runDetectors, type Finding } from "./detectors";
import { listPairHealth } from "./pairs";

const REFRESH_MINUTES = 30;
/** Live depth trends need at least an hour of 5-minute samples before they mean anything. */
const MIN_LIVE_SAMPLES = 12;

function usd(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function insightKind(finding: Finding, poolCount: number): InsightKind {
  if (finding.kind === "venue-divergence") {
    return finding.metric.value > THRESHOLDS.criticalDivergenceBps && poolCount <= 2 ? "manipulation-risk" : "anomaly";
  }
  if (finding.kind === "stale-quotes") return "anomaly";
  return "liquidity-gap";
}

/**
 * Template text for detector findings. The insight-writer agent (Phase 2)
 * rewrites these from the same signals; until then the UI labels them as
 * template text, not AI output.
 */
function describe(finding: Finding, pair: string): { title: string; body: string } {
  const value = finding.metric.value;
  switch (finding.kind) {
    case "thin-depth":
      return {
        title: `${pair} is too thin to absorb ordinary trades`,
        body: `Only ${usd(value)} of liquidity sits within 2% of mid across ${finding.venueIds.length} venue(s). A trade of that size would move the price by 2% or more. Quoting here, even with small inventory, would meaningfully deepen the market.`,
      };
    case "wide-spread":
      return {
        title: `${pair} spread is ${value} bps at the best venue`,
        body: `The tightest venue still quotes ${value} bps between bid and ask, well above the ${THRESHOLDS.wideSpreadBps} bps threshold. Takers pay this on every round trip, which discourages flow and keeps the market thin.`,
      };
    case "venue-divergence":
      return {
        title: `${pair} trades ${value} bps apart on ${finding.venueIds.join(" and ")}`,
        body: `The same pair is priced ${value} bps differently on two venues. That usually closes through arbitrage. When it persists on thin pools, it can also mean one pool was pushed and left there, so treat quotes from the outlier with care.`,
      };
    case "stale-quotes":
      return {
        title: `${pair} on ${finding.venueIds[0]} has stale data`,
        body: `The latest update from ${finding.venueIds[0]} is ${value} minutes old. Routes through it may price against a book that has already moved, so the router marks them with a stale-data warning.`,
      };
  }
}

export function listInsights(snapshot: MarketSnapshot, query: InsightsQuery): InsightList {
  const live = snapshot.context.source === "live";
  const pairs = listPairHealth(snapshot);
  const pair = (pairId: string) => {
    const { base, quote } = splitPairId(pairId);
    return `${assetCode(snapshot, base)}/${assetCode(snapshot, quote)}`;
  };

  const fromFindings: Insight[] = runDetectors(snapshot).map((finding) => {
    const poolCount = snapshot.pools.filter((pool) => `${pool.base}~${pool.quote}` === finding.pairId).length;
    const text = describe(finding, pair(finding.pairId));
    return {
      id: findingId(finding),
      kind: insightKind(finding, poolCount),
      severity: finding.severity,
      pairId: finding.pairId,
      venueIds: finding.venueIds,
      title: text.title,
      body: text.body,
      signals: [
        { label: finding.metric.label, value: `${finding.metric.value} ${finding.metric.unit}` },
        { label: "Pools on pair", value: String(poolCount) },
        { label: "Venues", value: finding.venueIds.join(", ") },
      ],
      detector: { id: finding.kind, version: DETECTOR_VERSION },
      text: { origin: "template", provider: "template", promptVersion: null },
      detectedAt: detectedAt(finding, snapshot.now, live),
    };
  });

  const window = (samples: number) => (live ? `${Math.round(((samples - 1) * 5) / 60)} hours` : "24 hours");
  const forecasts: Insight[] = pairs.flatMap((health) => {
    if (live && health.depthTrend.length < MIN_LIVE_SAMPLES) return [];
    const first = health.depthTrend[0] ?? 0;
    const last = health.depthTrend.at(-1) ?? 0;
    if (first <= 0) return [];
    const change = (last - first) / first;
    if (change > -0.2) return [];
    return [
      {
        id: `depth-forecast-${health.pairId.replace("~", "-")}`,
        kind: "depth-forecast" as const,
        severity: change < -0.35 ? ("high" as const) : ("medium" as const),
        pairId: health.pairId,
        venueIds: health.depthByVenue.map((venue) => venue.venueId),
        title: `${pair(health.pairId)} depth fell ${Math.abs(round(change * 100, 0))}% over ${window(health.depthTrend.length)}`,
        body: `Depth within 2% went from ${usd(first)} to ${usd(last)}. If the trend holds, routes on this pair will see higher impact over the next day. This is a trend extrapolation, not a prediction of any venue's behavior.`,
        signals: [
          { label: `Depth ${window(health.depthTrend.length)} ago`, value: usd(first) },
          { label: "Depth now", value: usd(last) },
          { label: "Change", value: `${round(change * 100, 1)}%` },
        ],
        detector: { id: "depth-trend", version: DETECTOR_VERSION },
        text: { origin: "template" as const, provider: "template", promptVersion: null },
        detectedAt: new Date(snapshot.now.getTime() - (live ? 0 : 12 * 60_000)).toISOString(),
      },
    ];
  });

  const items = [...fromFindings, ...forecasts]
    .filter((item) => !query.severity || item.severity === query.severity)
    .filter((item) => !query.kind || item.kind === query.kind)
    .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));

  const refreshed = new Date(Math.floor(snapshot.now.getTime() / (REFRESH_MINUTES * 60_000)) * REFRESH_MINUTES * 60_000);
  return {
    items,
    counts: {
      low: items.filter((item) => item.severity === "low").length,
      medium: items.filter((item) => item.severity === "medium").length,
      high: items.filter((item) => item.severity === "high").length,
    },
    refreshedAt: refreshed.toISOString(),
    nextRefreshAt: new Date(refreshed.getTime() + REFRESH_MINUTES * 60_000).toISOString(),
  };
}
