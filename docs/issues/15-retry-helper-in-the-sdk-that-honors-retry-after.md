# Retry helper in the SDK that honors retry-after

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `sdk`, `complexity: medium`

## Context

`TidemindApiError` exposes `isRetryable` and `retryAfterSeconds`, but callers write their own retry loops.

## Acceptance criteria

- [ ] `withRetry(fn, { attempts, baseDelayMs, signal })` in `@tidemind/sdk`
- [ ] Retries only retryable codes; waits `retryAfterSeconds` when present, otherwise full-jitter backoff
- [ ] Stops immediately on abort
- [ ] Documented in `packages/sdk/README.md`

## Files or modules to touch

- `packages/sdk/src/retry.ts`
- `packages/sdk/src/index.ts`
- `packages/sdk/README.md`

## Test expectations

Unit tests with fake timers: honors retry-after, gives up after N attempts, never retries `VALIDATION_FAILED`, stops on abort.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
