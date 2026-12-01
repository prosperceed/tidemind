import { z } from "zod";
import { IsoDateTimeSchema, SlugSchema } from "./common";
import { PairIdSchema } from "./assets";

export const QuotingStrategyIdSchema = z.enum([
  "symmetric-spread",
  "inventory-skew",
  "volatility-band",
]);
export type QuotingStrategyId = z.infer<typeof QuotingStrategyIdSchema>;

export const RiskLimitsSchema = z
  .object({
    maxInventoryUsd: z.number().min(100).max(1_000_000),
    maxSkewPct: z.number().min(0).max(100),
    maxDailyLossUsd: z.number().min(0).max(100_000),
    maxOrderUsd: z.number().min(10).max(100_000),
    minSpreadBps: z.number().min(1).max(1_000),
    maxSpreadBps: z.number().min(1).max(2_000),
    killSwitch: z.boolean(),
  })
  .refine((value) => value.minSpreadBps <= value.maxSpreadBps, {
    message: "Minimum spread cannot exceed maximum spread",
    path: ["minSpreadBps"],
  })
  .refine((value) => value.maxOrderUsd <= value.maxInventoryUsd, {
    message: "Max order size cannot exceed max inventory",
    path: ["maxOrderUsd"],
  });
export type RiskLimits = z.infer<typeof RiskLimitsSchema>;

export const QuotingStrategyConfigSchema = z.object({
  strategyId: QuotingStrategyIdSchema,
  pairId: PairIdSchema,
  baseSpreadBps: z.number().min(1).max(2_000),
  levels: z.number().int().min(1).max(5),
  levelSpacingBps: z.number().min(1).max(500),
  orderSizeUsd: z.number().min(10).max(100_000),
  skewFactor: z.number().min(0).max(1),
});
export type QuotingStrategyConfig = z.infer<typeof QuotingStrategyConfigSchema>;

export const QuotingSimulationRequestSchema = z.object({
  strategy: QuotingStrategyConfigSchema,
  limits: RiskLimitsSchema,
});
export type QuotingSimulationRequest = z.infer<typeof QuotingSimulationRequestSchema>;

export const QuoteLevelSchema = z.object({
  side: z.enum(["bid", "ask"]),
  level: z.number().int().positive(),
  price: z.number().positive(),
  sizeUsd: z.number().nonnegative(),
  spreadBps: z.number().nonnegative(),
});
export type QuoteLevel = z.infer<typeof QuoteLevelSchema>;

export const LimitKeySchema = z.enum([
  "maxInventoryUsd",
  "maxSkewPct",
  "maxDailyLossUsd",
  "maxOrderUsd",
  "spreadBand",
]);
export type LimitKey = z.infer<typeof LimitKeySchema>;

export const LimitUsageSchema = z.object({
  key: LimitKeySchema,
  used: z.number(),
  max: z.number(),
  breached: z.boolean(),
});
export type LimitUsage = z.infer<typeof LimitUsageSchema>;

export const SimulatedPositionSchema = z.object({
  pairId: PairIdSchema,
  midPrice: z.number().positive(),
  inventoryBase: z.number(),
  inventoryQuote: z.number(),
  inventoryUsd: z.number(),
  skewPct: z.number(),
  pnlUsd: z.number(),
  fills24h: z.number().int().nonnegative(),
  quotes: z.array(QuoteLevelSchema),
  limitUsage: z.array(LimitUsageSchema),
  halted: z.boolean(),
});
export type SimulatedPosition = z.infer<typeof SimulatedPositionSchema>;

export const PnlPointSchema = z.object({
  t: IsoDateTimeSchema,
  pnlUsd: z.number(),
  inventoryUsd: z.number(),
});
export type PnlPoint = z.infer<typeof PnlPointSchema>;

export const QuotingStrategyInfoSchema = z.object({
  id: QuotingStrategyIdSchema,
  name: z.string().min(1).max(60),
  description: z.string().min(1).max(280),
});
export type QuotingStrategyInfo = z.infer<typeof QuotingStrategyInfoSchema>;

export const QuotingSimulationSchema = z.object({
  mode: z.literal("simulation"),
  runId: SlugSchema,
  position: SimulatedPositionSchema,
  pnlSeries: z.array(PnlPointSchema),
});
export type QuotingSimulation = z.infer<typeof QuotingSimulationSchema>;

export const QuotingStateSchema = z.object({
  mode: z.literal("simulation"),
  strategies: z.array(QuotingStrategyInfoSchema),
  pairs: z.array(PairIdSchema).min(1),
  defaults: QuotingSimulationRequestSchema,
});
export type QuotingState = z.infer<typeof QuotingStateSchema>;
