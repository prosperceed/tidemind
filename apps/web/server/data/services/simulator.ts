import type { BacktestConfig, BacktestPoint, BacktestResult } from "@tidemind/schemas";
import { canonicalJson } from "@tidemind/ai";
import { quoteRoutes } from "../router/fixture-router";
import { hashString, round, seededRandom, toDecimalString } from "../random";
import { usdPrice, type MarketSnapshot } from "../snapshot";

const INTERVAL_HOURS = { "1h": 1, "4h": 4, "1d": 24 } as const;
const MAX_POINTS = 360;

type Baseline = { slippageBps: number; feeBps: number; venueShare: Map<string, number> };

/** Slippage in bps of one routed trade against mid, including fees. */
function routedCost(snapshot: MarketSnapshot, config: BacktestConfig, venues?: string[]): Baseline | null {
  const amountIn = config.notionalUsd / usdPrice(snapshot, config.from);
  const quote = quoteRoutes(snapshot, {
    from: config.from,
    to: config.to,
    amount: toDecimalString(amountIn),
    mode: "strict-send",
    maxHops: config.strategy === "single-venue" ? 1 : 3,
    slippageBps: config.slippageBps,
    venues,
  });
  const best = quote.routes[0];
  if (!best) return null;
  const share = new Map<string, number>();
  for (const leg of best.legs) {
    for (const venue of new Set(leg.hops.map((hop) => hop.venueId))) {
      share.set(venue, (share.get(venue) ?? 0) + leg.share);
    }
  }
  return {
    slippageBps: Math.max(0, (1 - best.effectivePrice / quote.midPrice) * 10_000),
    feeBps: best.feeBps,
    venueShare: share,
  };
}

/**
 * Fixture backtest. Prices the configured trade once against current fixture
 * pools, then replays it over the period with a seeded depth path, so slippage
 * moves the way it would if depth rose and fell. Real ledger replay lands in
 * /simulator in Phase 5 behind the same request and result schemas.
 */
export function runBacktest(snapshot: MarketSnapshot, config: BacktestConfig): BacktestResult | null {
  const strategyVenues = config.strategy === "single-venue" ? [config.baselineVenueId] : undefined;
  const strategy = routedCost(snapshot, config, strategyVenues);
  const baseline = routedCost(snapshot, { ...config, strategy: "single-venue" }, [config.baselineVenueId]);
  if (!strategy) return null;

  const hours = INTERVAL_HOURS[config.interval];
  const steps = Math.min(MAX_POINTS, Math.floor((config.days * 24) / hours));
  const seed = hashString(canonicalJson(config));
  const random = seededRandom(seed);
  const end = new Date(Math.floor(snapshot.now.getTime() / 3_600_000) * 3_600_000);
  const start = new Date(end.getTime() - steps * hours * 3_600_000);
  const twapFactor = config.strategy === "twap-split" ? 0.62 : 1;

  let depth = 1;
  let savings = 0;
  let worst = 0;
  let totalStrategy = 0;
  let totalBaseline = 0;
  let filled = 0;
  let fees = 0;
  const series: BacktestPoint[] = [];

  for (let i = 0; i < steps; i += 1) {
    depth = Math.min(1.8, Math.max(0.35, depth * (1 + (random() - 0.5) * 0.18) + (1 - depth) * 0.1));
    const impactScale = 1 / depth;
    const slip = strategy.feeBps + (strategy.slippageBps - strategy.feeBps) * impactScale * twapFactor;
    const base = baseline ? baseline.feeBps + (baseline.slippageBps - baseline.feeBps) * impactScale : slip;
    const fills = base < 2_000;
    if (fills) filled += 1;
    totalStrategy += slip;
    totalBaseline += base;
    worst = Math.max(worst, slip);
    savings += ((base - slip) / 10_000) * config.notionalUsd;
    fees += (strategy.feeBps / 10_000) * config.notionalUsd;
    series.push({
      t: new Date(start.getTime() + (i + 1) * hours * 3_600_000).toISOString(),
      slippageBps: round(slip, 2),
      baselineSlippageBps: round(base, 2),
      cumulativeSavingsUsd: round(savings, 2),
    });
  }

  const shareTotal = [...strategy.venueShare.values()].reduce((sum, value) => sum + value, 0) || 1;

  return {
    id: `bt-${seed.toString(36)}`,
    config,
    dataset: {
      source: snapshot.context.source === "live" ? "synthetic" : "fixture",
      description:
        snapshot.context.source === "live"
          ? "Current live pools replayed along a seeded depth path. Not historical ledger data."
          : "Fixture pools replayed with a seeded depth path. Not historical ledger data.",
      periodStart: start.toISOString(),
      periodEnd: end.toISOString(),
    },
    summary: {
      trades: steps,
      filledPct: steps ? round((filled / steps) * 100, 1) : 0,
      avgSlippageBps: steps ? round(totalStrategy / steps, 2) : 0,
      baselineAvgSlippageBps: steps ? round(totalBaseline / steps, 2) : 0,
      worstSlippageBps: round(worst, 2),
      savingsUsd: round(savings, 2),
      feesUsd: round(fees, 2),
    },
    series,
    venueShare: [...strategy.venueShare]
      .map(([venueId, share]) => ({ venueId, share: round(share / shareTotal, 4) }))
      .sort((a, b) => b.share - a.share),
    completedAt: snapshot.now.toISOString(),
  };
}
