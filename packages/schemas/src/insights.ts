import { z } from "zod";
import { IsoDateTimeSchema, LabelValueSchema, SeveritySchema, SlugSchema } from "./common";
import { PairIdSchema } from "./assets";
import { VenueIdSchema } from "./venues";

export const InsightKindSchema = z.enum([
  "liquidity-gap",
  "anomaly",
  "manipulation-risk",
  "depth-forecast",
]);
export type InsightKind = z.infer<typeof InsightKindSchema>;

export const InsightTextOriginSchema = z.enum(["model", "template"]);
export type InsightTextOrigin = z.infer<typeof InsightTextOriginSchema>;

export const InsightSchema = z.object({
  id: SlugSchema,
  kind: InsightKindSchema,
  severity: SeveritySchema,
  pairId: PairIdSchema,
  venueIds: z.array(VenueIdSchema),
  title: z.string().min(1).max(140),
  body: z.string().min(1).max(600),
  /** Deterministic detector outputs the text was written from. */
  signals: z.array(LabelValueSchema).min(1),
  detector: z.object({
    id: SlugSchema,
    version: z.string().min(1).max(20),
  }),
  text: z.object({
    origin: InsightTextOriginSchema,
    provider: z.string().min(1).max(40),
    promptVersion: z.string().max(40).nullable(),
  }),
  detectedAt: IsoDateTimeSchema,
});
export type Insight = z.infer<typeof InsightSchema>;

export const InsightsQuerySchema = z.object({
  severity: SeveritySchema.optional(),
  kind: InsightKindSchema.optional(),
});
export type InsightsQuery = z.infer<typeof InsightsQuerySchema>;

export const InsightListSchema = z.object({
  items: z.array(InsightSchema),
  counts: z.object({
    low: z.number().int().nonnegative(),
    medium: z.number().int().nonnegative(),
    high: z.number().int().nonnegative(),
  }),
  refreshedAt: IsoDateTimeSchema,
  nextRefreshAt: IsoDateTimeSchema,
});
export type InsightList = z.infer<typeof InsightListSchema>;
