import { z } from "zod";
import { IsoDateTimeSchema, LabelValueSchema, SlugSchema } from "./common";
import { RouteCandidateSchema, RouteQuoteSchema } from "./routes";

/**
 * Shape the model must return for a route explanation. Every field is required
 * and objects are closed, so the same schema works with strict structured output.
 */
export const RouteExplanationSchema = z.strictObject({
  summary: z.string().min(20).max(420),
  reasons: z
    .array(
      z.strictObject({
        title: z.string().min(3).max(70),
        detail: z.string().min(10).max(280),
      }),
    )
    .min(2)
    .max(4),
  risks: z.array(z.string().min(5).max(220)).max(3),
  confidence: z.enum(["low", "medium", "high"]),
});
export type RouteExplanation = z.infer<typeof RouteExplanationSchema>;

export const ExplainRouteRequestSchema = z
  .object({
    quote: RouteQuoteSchema,
    selectedRouteId: SlugSchema,
  })
  .refine((value) => value.quote.routes.some((route) => route.id === value.selectedRouteId), {
    message: "selectedRouteId must match a route in the quote",
    path: ["selectedRouteId"],
  });
export type ExplainRouteRequest = z.infer<typeof ExplainRouteRequestSchema>;

export const AiOriginSchema = z.enum(["model", "cache", "fallback"]);
export type AiOrigin = z.infer<typeof AiOriginSchema>;

export const AiFallbackReasonSchema = z.enum([
  "no-provider",
  "disabled",
  "rate-limited",
  "timeout",
  "invalid-output",
  "provider-error",
]);
export type AiFallbackReason = z.infer<typeof AiFallbackReasonSchema>;

export const AiProvenanceSchema = z.object({
  origin: AiOriginSchema,
  /** Provider id, for example "groq", "ollama", "mock", or "template" for the deterministic fallback. */
  provider: z.string().min(1).max(40),
  model: z.string().max(120).nullable(),
  promptVersion: z.string().min(1).max(40),
  fallbackReason: AiFallbackReasonSchema.nullable(),
  generatedAt: IsoDateTimeSchema,
});
export type AiProvenance = z.infer<typeof AiProvenanceSchema>;

export const ExplainRouteResponseSchema = z.object({
  explanation: RouteExplanationSchema,
  provenance: AiProvenanceSchema,
  /** The public market inputs the explanation was based on, shown in the UI. */
  inputsUsed: z.array(LabelValueSchema),
});
export type ExplainRouteResponse = z.infer<typeof ExplainRouteResponseSchema>;

/** Compact, public-data-only view of a route that is sent to a model. */
export const RouteExplainerInputSchema = z.object({
  pair: z.object({ from: z.string(), to: z.string() }),
  amountIn: z.string(),
  midPrice: z.number(),
  chosen: RouteCandidateSchema.pick({
    amountOut: true,
    priceImpactBps: true,
    feeBps: true,
    venues: true,
    hopCount: true,
    isSplit: true,
    warnings: true,
  }).extend({
    legs: z.array(
      z.object({
        sharePct: z.number(),
        path: z.array(z.string()),
        venues: z.array(z.string()),
      }),
    ),
  }),
  alternatives: z.array(
    z.object({
      venues: z.array(z.string()),
      shortfallBps: z.number(),
      priceImpactBps: z.number(),
      feeBps: z.number(),
    }),
  ),
});
export type RouteExplainerInput = z.infer<typeof RouteExplainerInputSchema>;

/** Shape the model must return for one insight. Closed, so strict structured output works. */
export const InsightTextSchema = z.strictObject({
  title: z.string().min(10).max(120),
  body: z.string().min(40).max(520),
});
export type InsightText = z.infer<typeof InsightTextSchema>;

/** Public market facts about one detector finding. No wallet, user or account data. */
export const InsightWriterInputSchema = z.object({
  kind: z.enum(["liquidity-gap", "anomaly", "manipulation-risk", "depth-forecast"]),
  severity: z.enum(["low", "medium", "high"]),
  pair: z.string().min(3).max(30),
  venues: z.array(z.string().min(1).max(40)).max(8),
  signals: z.array(LabelValueSchema).min(1).max(8),
});
export type InsightWriterInput = z.infer<typeof InsightWriterInputSchema>;
