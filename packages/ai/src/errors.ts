export type LlmErrorKind =
  | "rate-limited"
  | "timeout"
  | "invalid-output"
  | "unavailable"
  | "auth"
  | "bad-request"
  | "aborted";

const RETRYABLE: ReadonlySet<LlmErrorKind> = new Set(["rate-limited", "timeout", "invalid-output", "unavailable"]);

export class LlmError extends Error {
  readonly kind: LlmErrorKind;
  readonly provider: string;
  readonly status: number | null;
  readonly retryAfterMs: number | null;

  constructor(init: {
    kind: LlmErrorKind;
    provider: string;
    message: string;
    status?: number | null;
    retryAfterMs?: number | null;
    cause?: unknown;
  }) {
    super(init.message, { cause: init.cause });
    this.name = "LlmError";
    this.kind = init.kind;
    this.provider = init.provider;
    this.status = init.status ?? null;
    this.retryAfterMs = init.retryAfterMs ?? null;
  }

  /** Whether trying again, or trying the next provider, could succeed. */
  get isRetryable(): boolean {
    return RETRYABLE.has(this.kind);
  }
}

export function isLlmError(value: unknown): value is LlmError {
  return value instanceof LlmError;
}

export function errorKindFromStatus(status: number): LlmErrorKind {
  if (status === 429 || status === 498) return "rate-limited";
  if (status === 401 || status === 403) return "auth";
  if (status === 408 || status === 504) return "timeout";
  if (status >= 500) return "unavailable";
  return "bad-request";
}

export function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000);
  const date = Date.parse(header);
  if (Number.isNaN(date)) return null;
  return Math.max(0, date - Date.now());
}
