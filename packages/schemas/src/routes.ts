import { z } from "zod";
import { DecimalStringSchema, IsoDateTimeSchema, PositiveDecimalStringSchema, SlugSchema } from "./common";
import { AssetIdSchema } from "./assets";
import { VenueIdSchema } from "./venues";

export const RouteModeSchema = z.enum(["strict-send"]);
export type RouteMode = z.infer<typeof RouteModeSchema>;

export const RouteQuoteRequestSchema = z
  .object({
    from: AssetIdSchema,
    to: AssetIdSchema,
    amount: PositiveDecimalStringSchema,
    mode: RouteModeSchema.default("strict-send"),
    maxHops: z.number().int().min(1).max(4).default(3),
    slippageBps: z.number().int().min(1).max(500).default(50),
    venues: z.array(VenueIdSchema).min(1).optional(),
  })
  .refine((value) => value.from !== value.to, {
    message: "From and to assets must differ",
    path: ["to"],
  });
export type RouteQuoteRequest = z.infer<typeof RouteQuoteRequestSchema>;
export type RouteQuoteRequestInput = z.input<typeof RouteQuoteRequestSchema>;

export const HopSchema = z.object({
  venueId: VenueIdSchema,
  poolId: SlugSchema,
  assetIn: AssetIdSchema,
  assetOut: AssetIdSchema,
  amountIn: DecimalStringSchema,
  amountOut: DecimalStringSchema,
  feeBps: z.number().nonnegative(),
  priceImpactBps: z.number().nonnegative(),
});
export type Hop = z.infer<typeof HopSchema>;

export const RouteLegSchema = z.object({
  /** Fraction of the input amount sent down this leg, 0 to 1. */
  share: z.number().gt(0).max(1),
  amountIn: DecimalStringSchema,
  amountOut: DecimalStringSchema,
  hops: z.array(HopSchema).min(1),
});
export type RouteLeg = z.infer<typeof RouteLegSchema>;

export const RouteWarningSchema = z.enum([
  "high-price-impact",
  "thin-pool",
  "stale-data",
  "single-venue-concentration",
]);
export type RouteWarning = z.infer<typeof RouteWarningSchema>;

export const FeeLineSchema = z.object({
  venueId: VenueIdSchema,
  feeBps: z.number().nonnegative(),
  /** Fee charged, expressed in the input asset. */
  amountIn: DecimalStringSchema,
});
export type FeeLine = z.infer<typeof FeeLineSchema>;

export const RouteCandidateSchema = z.object({
  id: SlugSchema,
  rank: z.number().int().positive(),
  legs: z.array(RouteLegSchema).min(1),
  amountIn: DecimalStringSchema,
  amountOut: DecimalStringSchema,
  minAmountOut: DecimalStringSchema,
  /** Output per unit of input after fees and impact. */
  effectivePrice: z.number().positive(),
  priceImpactBps: z.number().nonnegative(),
  feeBps: z.number().nonnegative(),
  fees: z.array(FeeLineSchema),
  venues: z.array(VenueIdSchema).min(1),
  hopCount: z.number().int().positive(),
  isSplit: z.boolean(),
  /** How much less this route returns than the best route, in bps. 0 for the best. */
  shortfallBps: z.number().nonnegative(),
  warnings: z.array(RouteWarningSchema),
});
export type RouteCandidate = z.infer<typeof RouteCandidateSchema>;

export const RouteQuoteSchema = z.object({
  request: z.object({
    from: AssetIdSchema,
    to: AssetIdSchema,
    amount: PositiveDecimalStringSchema,
    mode: RouteModeSchema,
    maxHops: z.number().int(),
    slippageBps: z.number().int(),
  }),
  /** Reference output per unit of input with zero size and zero fees. */
  midPrice: z.number().positive(),
  routes: z.array(RouteCandidateSchema),
  bestRouteId: SlugSchema.nullable(),
  quotedAt: IsoDateTimeSchema,
  expiresAt: IsoDateTimeSchema,
});
export type RouteQuote = z.infer<typeof RouteQuoteSchema>;
