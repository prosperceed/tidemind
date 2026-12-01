# Rate limit headers on AI routes

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `api`, `complexity: trivial`, `good first issue`

## Context

Clients only learn about the AI rate limit when they hit it.

## Acceptance criteria

- [ ] `/api/ai/*` responses include `x-ratelimit-limit` and `x-ratelimit-remaining`
- [ ] 429 responses keep `retry-after` and `retryAfterSeconds`
- [ ] Documented in `docs/api.md`

## Files or modules to touch

- `apps/web/server/http/rate-limit.ts`
- `apps/web/server/http/handler.ts`
- `docs/api.md`

## Test expectations

Unit test for the limiter's remaining count; API test asserting the headers decrease across calls.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
