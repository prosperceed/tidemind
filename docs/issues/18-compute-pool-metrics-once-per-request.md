# Compute pool metrics once per request

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `performance`, `complexity: medium`

## Context

`getOverview` calls `listPairHealth` and `runDetectors`, and both call `allPoolMetrics`, which runs bisection depth searches for every pool. The work is repeated within one request.

## Acceptance criteria

- [ ] Memoize pool metrics per `MarketSnapshot` (for example a `WeakMap` keyed by snapshot)
- [ ] No change to any API response
- [ ] Measure before and after for `/api/market/overview` and note the numbers in the PR

## Files or modules to touch

- `apps/web/server/data/services/pool-metrics.ts`
- `apps/web/server/data/snapshot.ts`

## Test expectations

A unit test that metrics are computed once per pool per snapshot (spy on the depth function); existing API tests stay green.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
