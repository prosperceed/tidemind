# Single-flight for identical in-flight AI requests

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `ai cache`, `complexity: medium`

## Context

Two identical explain requests that arrive together both miss the cache and both call the provider, which wastes free-tier quota.

## Acceptance criteria

- [ ] The route explainer shares one in-flight promise per cache key
- [ ] A failure is delivered to every waiter and nothing is cached
- [ ] Abort from one caller does not cancel the shared request for others

## Files or modules to touch

- `packages/ai/src/agents/route-explainer.ts`
- `packages/ai/src/single-flight.ts`

## Test expectations

Tests: two concurrent calls result in one provider call; failures propagate to both; one caller aborting leaves the other's result intact.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
