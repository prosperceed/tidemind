import { z } from "zod";
import { IsoDateTimeSchema, SeveritySchema, SlugSchema } from "./common";
import { AssetIdSchema, PairIdSchema } from "./assets";
import { VenueIdSchema } from "./venues";

export const PairHealthStatusSchema = z.enum(["healthy", "thin", "critical"]);
export type PairHealthStatus = z.infer<typeof PairHealthStatusSchema>;

export const VenueDepthSchema = z.object({
  venueId: VenueIdSchema,
  depthUsd: z.number().nonnegative(),
});
export type VenueDepth = z.infer<typeof VenueDepthSchema>;

export const PairHealthSchema = z.object({
  pairId: PairIdSchema,
  base: AssetIdSchema,
  quote: AssetIdSchema,
  venueCount: z.number().int().nonnegative(),
  /** Combined depth across venues within 2% of mid, in USD. */
  depthUsd2pct: z.number().nonnegative(),
  depthByVenue: z.array(VenueDepthSchema),
  spreadBps: z.number().nonnegative(),
  /** Null when no volume source is available for this pair. */
  volume24hUsd: z.number().nonnegative().nullable(),
  /** 0 to 100. Deterministic score, see docs/architecture.md. */
  healthScore: z.number().min(0).max(100),
  status: PairHealthStatusSchema,
  /**
   * Depth samples, oldest first, in USD. Fixtures provide 24 hourly points;
   * live data provides the samples collected since the server started.
   */
  depthTrend: z.array(z.number().nonnegative()).min(1).max(96),
});
export type PairHealth = z.infer<typeof PairHealthSchema>;

export const GapKindSchema = z.enum([
  "thin-depth",
  "wide-spread",
  "venue-divergence",
  "stale-quotes",
]);
export type GapKind = z.infer<typeof GapKindSchema>;

export const MetricUnitSchema = z.enum(["bps", "usd", "pct", "min"]);
export type MetricUnit = z.infer<typeof MetricUnitSchema>;

export const LiquidityGapSchema = z.object({
  id: SlugSchema,
  pairId: PairIdSchema,
  kind: GapKindSchema,
  severity: SeveritySchema,
  metric: z.object({
    label: z.string().min(1).max(60),
    value: z.number(),
    unit: MetricUnitSchema,
  }),
  detectedAt: IsoDateTimeSchema,
});
export type LiquidityGap = z.infer<typeof LiquidityGapSchema>;

export const AlertKindSchema = z.enum(["gap", "anomaly", "venue"]);
export type AlertKind = z.infer<typeof AlertKindSchema>;

export const AlertSchema = z.object({
  id: SlugSchema,
  kind: AlertKindSchema,
  severity: SeveritySchema,
  title: z.string().min(1).max(140),
  pairId: PairIdSchema.nullable(),
  venueId: VenueIdSchema.nullable(),
  detectedAt: IsoDateTimeSchema,
});
export type Alert = z.infer<typeof AlertSchema>;

export const MarketOverviewSchema = z.object({
  totals: z.object({
    trackedPairs: z.number().int().nonnegative(),
    venues: z.number().int().nonnegative(),
    depthUsd2pct: z.number().nonnegative(),
    medianSpreadBps: z.number().nonnegative(),
    thinPairs: z.number().int().nonnegative(),
  }),
  healthDistribution: z.object({
    healthy: z.number().int().nonnegative(),
    thin: z.number().int().nonnegative(),
    critical: z.number().int().nonnegative(),
  }),
  pairs: z.array(PairHealthSchema),
  topGaps: z.array(LiquidityGapSchema),
  recentAlerts: z.array(AlertSchema),
});
export type MarketOverview = z.infer<typeof MarketOverviewSchema>;

export const DepthLevelSchema = z.object({
  /** Distance from mid in basis points. Negative for bids, positive for asks. */
  offsetBps: z.number(),
  price: z.number().positive(),
  cumulativeUsd: z.number().nonnegative(),
});
export type DepthLevel = z.infer<typeof DepthLevelSchema>;

export const DepthQuerySchema = z.object({
  pair: PairIdSchema,
});
export type DepthQuery = z.infer<typeof DepthQuerySchema>;

export const PairDepthSchema = z.object({
  pairId: PairIdSchema,
  midPrice: z.number().positive(),
  bids: z.array(DepthLevelSchema),
  asks: z.array(DepthLevelSchema),
  byVenue: z.array(VenueDepthSchema),
});
export type PairDepth = z.infer<typeof PairDepthSchema>;
