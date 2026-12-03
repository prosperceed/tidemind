import "server-only";
import { TokenBucketLimiter, clientKey, type RateLimitDecision } from "../http/rate-limit";

const signIn = new TokenBucketLimiter({ perMinute: 20 });

/** Per-client limit shared by the challenge and verify endpoints. */
export function walletSignInRateLimit(request: Request): RateLimitDecision {
  return signIn.take(clientKey(request));
}
