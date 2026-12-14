import { z } from "zod";
import { DecimalStringSchema, IsoDateTimeSchema, NetworkSchema, StellarAccountIdSchema } from "./common";
import { AssetIdSchema } from "./assets";
import { RouteQuoteRequestSchema } from "./routes";
import { VenueIdSchema } from "./venues";

/** Highest Tidemind fee on a swap, in bps. The swap-router contract enforces the same cap. */
export const MAX_SWAP_FEE_BPS = 50;

/** Venues whose routes can be executed today, as Classic path payments. */
export const EXECUTABLE_VENUES = ["sdex", "classic-pools"] as const;

export const SwapConfigSchema = z.object({
  enabled: z.boolean(),
  /** Why swaps are off, when they are. */
  reason: z.enum(["disabled", "network", "misconfigured"]).nullable(),
  network: NetworkSchema,
  feeBps: z.number().int().min(0).max(MAX_SWAP_FEE_BPS),
  maxFeeBps: z.literal(MAX_SWAP_FEE_BPS),
  venues: z.array(VenueIdSchema),
});
export type SwapConfig = z.infer<typeof SwapConfigSchema>;

export const SwapPrepareRequestSchema = z.strictObject({
  /** The same request the route quote was made with. The server quotes again. */
  quote: RouteQuoteRequestSchema,
  routeId: z.string().min(1).max(64),
  /** Seconds the signed transaction stays valid. */
  deadlineSeconds: z.number().int().min(30).max(600).default(120),
});
export type SwapPrepareRequest = z.infer<typeof SwapPrepareRequestSchema>;
export type SwapPrepareRequestInput = z.input<typeof SwapPrepareRequestSchema>;

export const SwapCheckSchema = z.object({
  id: z.enum(["account", "balance", "trustline", "venues", "route", "warnings"]),
  status: z.enum(["pass", "warn", "fail"]),
  message: z.string().max(300),
});
export type SwapCheck = z.infer<typeof SwapCheckSchema>;

export const SwapFeeSchema = z.object({
  bps: z.number().int().min(0).max(MAX_SWAP_FEE_BPS),
  amount: DecimalStringSchema,
  asset: AssetIdSchema,
  treasury: StellarAccountIdSchema.nullable(),
  /** Why no fee is charged on this swap, when none is. */
  waived: z.enum(["no-fee", "treasury-cannot-hold", "too-small"]).nullable(),
});
export type SwapFee = z.infer<typeof SwapFeeSchema>;

export const SwapLegPlanSchema = z.object({
  sendAmount: DecimalStringSchema,
  /** Assets between the input and the output, in order. Empty for a direct swap. */
  path: z.array(AssetIdSchema).max(5),
  venues: z.array(VenueIdSchema).min(1),
  expectedOut: DecimalStringSchema,
  minOut: DecimalStringSchema,
});
export type SwapLegPlan = z.infer<typeof SwapLegPlanSchema>;

export const SwapPreparationSchema = z.object({
  /** Hash of the unsigned transaction. Submit must send the same transaction back. */
  preparationId: z.string().regex(/^[0-9a-f]{64}$/),
  /** Unsigned transaction envelope (base64 XDR), or null when a check failed. */
  xdr: z.string().max(20_000).nullable(),
  networkPassphrase: z.string(),
  network: NetworkSchema,
  source: StellarAccountIdSchema,
  from: AssetIdSchema,
  to: AssetIdSchema,
  amountIn: DecimalStringSchema,
  fee: SwapFeeSchema,
  legs: z.array(SwapLegPlanSchema).min(1),
  expectedOut: DecimalStringSchema,
  minOut: DecimalStringSchema,
  slippageBps: z.number().int(),
  priceImpactBps: z.number().nonnegative(),
  networkFeeXlm: DecimalStringSchema,
  expiresAt: IsoDateTimeSchema,
  checks: z.array(SwapCheckSchema),
  canSubmit: z.boolean(),
});
export type SwapPreparation = z.infer<typeof SwapPreparationSchema>;

export const SwapSubmitRequestSchema = z.strictObject({
  preparationId: z.string().regex(/^[0-9a-f]{64}$/),
  signedXdr: z.string().min(1).max(20_000).regex(/^[A-Za-z0-9+/]+={0,2}$/, "Expected base64 XDR"),
});
export type SwapSubmitRequest = z.infer<typeof SwapSubmitRequestSchema>;

export const SwapResultSchema = z.object({
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  ledger: z.number().int().positive(),
  /** Horizon's record of the transaction. */
  transactionUrl: z.url(),
});
export type SwapResult = z.infer<typeof SwapResultSchema>;
