import "server-only";
import { createAiRuntime, type AiRuntime } from "@tidemind/ai";
import { getServerEnv, type ServerEnv } from "./env";
import { TokenBucketLimiter, clientKey, type RateLimitDecision } from "./http/rate-limit";

let runtime: { env: ServerEnv; runtime: AiRuntime } | null = null;
let limiter: { perMinute: number; bucket: TokenBucketLimiter } | null = null;

/** One AI runtime per server env. Provider keys stay inside it and never reach a response. */
export function getAiRuntime(): AiRuntime {
  const env = getServerEnv();
  if (runtime?.env !== env) runtime = { env, runtime: createAiRuntime(env) };
  return runtime.runtime;
}

/** Per-client token bucket for /api/ai/*. Rebuilt when an admin changes the limit. */
export function aiRateLimit(request: Request, perMinute: number): RateLimitDecision {
  if (!limiter || limiter.perMinute !== perMinute) {
    limiter = { perMinute, bucket: new TokenBucketLimiter({ perMinute }) };
  }
  return limiter.bucket.take(clientKey(request));
}
