import { z } from "zod";
import { IsoDateTimeSchema, SlugSchema, SortOrderSchema } from "./common";
import { AssetIdSchema, PairIdSchema } from "./assets";

export const VenueKindSchema = z.enum(["sdex", "classic-pool", "soroban-amm"]);
export type VenueKind = z.infer<typeof VenueKindSchema>;

export const PoolModelSchema = z.enum([
  "orderbook",
  "constant-product",
  "stable",
  "weighted",
  "concentrated",
]);
export type PoolModel = z.infer<typeof PoolModelSchema>;

export const VenueStatusSchema = z.enum(["active", "degraded", "offline"]);
export type VenueStatus = z.infer<typeof VenueStatusSchema>;

export const VenueIdSchema = SlugSchema;
export type VenueId = z.infer<typeof VenueIdSchema>;

export const AdapterModeSchema = z.enum(["fixture", "live"]);
export type AdapterMode = z.infer<typeof AdapterModeSchema>;

export const VenueSchema = z.object({
  id: VenueIdSchema,
  name: z.string().min(1).max(60),
  kind: VenueKindSchema,
  models: z.array(PoolModelSchema).min(1),
  status: VenueStatusSchema,
  docsUrl: z.url(),
  adapter: z.object({
    id: SlugSchema,
    mode: AdapterModeSchema,
  }),
  poolCount: z.number().int().nonnegative(),
  tvlUsd: z.number().nonnegative(),
  /** Null when the data source cannot attribute volume to this venue. */
  volume24hUsd: z.number().nonnegative().nullable(),
});
export type Venue = z.infer<typeof VenueSchema>;

export const PlannedVenueSchema = z.object({
  id: VenueIdSchema,
  name: z.string().min(1).max(60),
  docsUrl: z.url(),
});
export type PlannedVenue = z.infer<typeof PlannedVenueSchema>;

export const VenueListSchema = z.object({
  items: z.array(VenueSchema),
  /** Venues this data source cannot serve yet. Their adapters are open contributor issues. */
  planned: z.array(PlannedVenueSchema).default([]),
});
export type VenueList = z.infer<typeof VenueListSchema>;

export const PoolSummarySchema = z.object({
  id: SlugSchema,
  venueId: VenueIdSchema,
  pairId: PairIdSchema,
  base: AssetIdSchema,
  quote: AssetIdSchema,
  model: PoolModelSchema,
  feeBps: z.number().nonnegative().max(10_000),
  tvlUsd: z.number().nonnegative(),
  depthUsd2pct: z.number().nonnegative(),
  spreadBps: z.number().nonnegative(),
  /** Null when volume is only known per pair, not per pool. */
  volume24hUsd: z.number().nonnegative().nullable(),
  updatedAt: IsoDateTimeSchema,
});
export type PoolSummary = z.infer<typeof PoolSummarySchema>;

export const PoolSortKeySchema = z.enum([
  "tvlUsd",
  "depthUsd2pct",
  "spreadBps",
  "volume24hUsd",
  "feeBps",
]);
export type PoolSortKey = z.infer<typeof PoolSortKeySchema>;

export const PoolsQuerySchema = z.object({
  venue: VenueIdSchema.optional(),
  kind: VenueKindSchema.optional(),
  q: z.string().trim().max(40).optional(),
  sort: PoolSortKeySchema.default("depthUsd2pct"),
  order: SortOrderSchema.default("desc"),
});
export type PoolsQuery = z.infer<typeof PoolsQuerySchema>;

export const PoolListSchema = z.object({
  items: z.array(PoolSummarySchema),
  total: z.number().int().nonnegative(),
});
export type PoolList = z.infer<typeof PoolListSchema>;
