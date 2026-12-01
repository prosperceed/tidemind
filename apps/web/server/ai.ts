import "server-only";
import { createAiRuntime, type AiRuntime } from "@tidemind/ai";
import { getServerEnv } from "./env";
import { TokenBucketLimiter, clientKey, type RateLimitDecision } from "./http/rate-limit";

let runtime: AiRuntime | null = null;
let limiter: { perMinute: number; bucket: TokenBucketLimiter } | null = null;

/** One AI runtime per server process. Provider keys stay inside it and never reach a response. */
export function getAiRuntime(): AiRuntime {
  runtime ??= createAiRuntime(getServerEnv());
  return runtime;
}

/** Per-client token bucket for /api/ai/*. Rebuilt when an admin changes the limit. */
export function aiRateLimit(request: Request, perMinute: number): RateLimitDecision {
  if (!limiter || limiter.perMinute !== perMinute) {
    limiter = { perMinute, bucket: new TokenBucketLimiter({ perMinute }) };
  }
  return limiter.bucket.take(clientKey(request));
}
