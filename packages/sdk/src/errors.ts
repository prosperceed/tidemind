import type { ErrorCode, ErrorDetail } from "@tidemind/schemas";

/** Server error codes plus failures that can only happen on the client side. */
export type ClientErrorCode = ErrorCode | "NETWORK_ERROR" | "INVALID_RESPONSE" | "ABORTED";

export class TidemindApiError extends Error {
  readonly code: ClientErrorCode;
  readonly status: number | null;
  readonly requestId: string | null;
  readonly details: ErrorDetail[];
  readonly retryAfterSeconds: number | null;

  constructor(init: {
    code: ClientErrorCode;
    message: string;
    status?: number | null;
    requestId?: string | null;
    details?: ErrorDetail[];
    retryAfterSeconds?: number | null;
  }) {
    super(init.message);
    this.name = "TidemindApiError";
    this.code = init.code;
    this.status = init.status ?? null;
    this.requestId = init.requestId ?? null;
    this.details = init.details ?? [];
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
  }

  get isRetryable(): boolean {
    return (
      this.code === "NETWORK_ERROR" ||
      this.code === "RATE_LIMITED" ||
      this.code === "UPSTREAM_UNAVAILABLE" ||
      this.code === "AI_UNAVAILABLE" ||
      this.code === "INTERNAL_ERROR"
    );
  }
}

export function isTidemindApiError(value: unknown): value is TidemindApiError {
  return value instanceof TidemindApiError;
}
