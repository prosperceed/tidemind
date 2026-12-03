import { z } from "zod";
import { DataSourceSchema, IsoDateTimeSchema, NetworkSchema } from "./common";

export const ResponseMetaSchema = z.object({
  requestId: z.string().min(1),
  generatedAt: IsoDateTimeSchema,
  source: DataSourceSchema,
  network: NetworkSchema,
});
export type ResponseMeta = z.infer<typeof ResponseMetaSchema>;

/**
 * Stable error codes. Clients branch on these, so never rename one.
 * Add new codes at the end and document them in docs/api.md.
 */
export const ErrorCodeSchema = z.enum([
  "BAD_REQUEST",
  "VALIDATION_FAILED",
  "NOT_FOUND",
  "METHOD_NOT_ALLOWED",
  "RATE_LIMITED",
  "UPSTREAM_UNAVAILABLE",
  "AI_UNAVAILABLE",
  "INTERNAL_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "CONFLICT",
  "NOT_CONFIGURED",
  "TRANSACTION_FAILED",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const ErrorDetailSchema = z.object({
  path: z.string(),
  message: z.string(),
});
export type ErrorDetail = z.infer<typeof ErrorDetailSchema>;

export const ApiErrorSchema = z.object({
  code: ErrorCodeSchema,
  message: z.string().min(1),
  requestId: z.string().min(1),
  details: z.array(ErrorDetailSchema).optional(),
  retryAfterSeconds: z.number().int().nonnegative().optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const ErrorEnvelopeSchema = z.object({
  ok: z.literal(false),
  error: ApiErrorSchema,
});
export type ErrorEnvelope = z.infer<typeof ErrorEnvelopeSchema>;

export function successEnvelope<T extends z.ZodType>(data: T) {
  return z.object({
    ok: z.literal(true),
    data,
    meta: ResponseMetaSchema,
  });
}

export type SuccessEnvelope<T> = {
  ok: true;
  data: T;
  meta: ResponseMeta;
};

export type Envelope<T> = SuccessEnvelope<T> | ErrorEnvelope;

export function envelope<T extends z.ZodType>(data: T) {
  return z.discriminatedUnion("ok", [successEnvelope(data), ErrorEnvelopeSchema]);
}

export const HTTP_STATUS_BY_CODE: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  VALIDATION_FAILED: 422,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  RATE_LIMITED: 429,
  UPSTREAM_UNAVAILABLE: 502,
  AI_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  CONFLICT: 409,
  NOT_CONFIGURED: 503,
  TRANSACTION_FAILED: 422,
};
