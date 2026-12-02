import { z } from "zod";
import { IsoDateTimeSchema, SlugSchema } from "./common";
import { AssetIdSchema } from "./assets";
import { VenueIdSchema } from "./venues";

export const BacktestStrategySchema = z.enum(["best-route", "single-venue", "twap-split"]);
export type BacktestStrategy = z.infer<typeof BacktestStrategySchema>;

export const BacktestIntervalSchema = z.enum(["1h", "4h", "1d"]);
export type BacktestInterval = z.infer<typeof BacktestIntervalSchema>;

export const BacktestConfigSchema = z
  .object({
    strategy: BacktestStrategySchema,
    from: AssetIdSchema,
    to: AssetIdSchema,
    notionalUsd: z.number().min(10).max(1_000_000),
    interval: BacktestIntervalSchema,
    days: z.number().int().min(1).max(90),
    slippageBps: z.number().int().min(1).max(500),
    baselineVenueId: VenueIdSchema,
  })
  .refine((value) => value.from !== value.to, {
    message: "From and to assets must differ",
    path: ["to"],
  });
export type BacktestConfig = z.infer<typeof BacktestConfigSchema>;

export const BacktestPointSchema = z.object({
  t: IsoDateTimeSchema,
  slippageBps: z.number(),
  baselineSlippageBps: z.number(),
  cumulativeSavingsUsd: z.number(),
});
export type BacktestPoint = z.infer<typeof BacktestPointSchema>;

export const BacktestResultSchema = z.object({
  id: SlugSchema,
  config: BacktestConfigSchema,
  dataset: z.object({
    /** fixture: synthetic pools; synthetic: live pools along a synthetic depth path; ledger-replay: history. */
    source: z.enum(["fixture", "synthetic", "ledger-replay"]),
    description: z.string().min(1).max(200),
    periodStart: IsoDateTimeSchema,
    periodEnd: IsoDateTimeSchema,
  }),
  summary: z.object({
    trades: z.number().int().nonnegative(),
    filledPct: z.number().min(0).max(100),
    avgSlippageBps: z.number(),
    baselineAvgSlippageBps: z.number(),
    worstSlippageBps: z.number(),
    savingsUsd: z.number(),
    feesUsd: z.number().nonnegative(),
  }),
  series: z.array(BacktestPointSchema),
  venueShare: z.array(
    z.object({
      venueId: VenueIdSchema,
      share: z.number().min(0).max(1),
    }),
  ),
  completedAt: IsoDateTimeSchema,
});
export type BacktestResult = z.infer<typeof BacktestResultSchema>;
