import "server-only";
import { createAiRuntime, type AiRuntime } from "@tidemind/ai";
import { getServerEnv } from "./env";
import { TokenBucketLimiter, clientKey } from "./http/rate-limit";

let runtime: AiRuntime | null = null;
let limiter: TokenBucketLimiter | null = null;

/** One AI runtime per server process. Provider keys stay inside it and never reach a response. */
export function getAiRuntime(): AiRuntime {
  runtime ??= createAiRuntime(getServerEnv());
  return runtime;
}

export function aiRateLimit(request: Request) {
  limiter ??= new TokenBucketLimiter({ perMinute: getServerEnv().AI_RATE_LIMIT_PER_MINUTE });
  return limiter.take(clientKey(request));
}
