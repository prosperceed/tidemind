import "server-only";
import { TokenBucketLimiter, clientKey, type RateLimitDecision } from "../http/rate-limit";

const swaps = new TokenBucketLimiter({ perMinute: 20 });

/** Per-client limit on preparing and submitting swaps; each call reads Horizon. */
export function swapRateLimit(request: Request): RateLimitDecision {
  return swaps.take(clientKey(request));
}
