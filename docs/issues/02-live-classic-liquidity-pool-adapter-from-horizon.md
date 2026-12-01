# Live Classic liquidity pool adapter from Horizon

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `venue adapter`, `complexity: medium`

## Context

Classic pools are constant product with a 30 bps fee (confirmed in `docs/research.md`). Horizon lists them at `GET /liquidity_pools` with a `reserves` filter. This adapter maps those records into the `constant-product` `PoolState`.

## Acceptance criteria

- [ ] `HorizonPoolAdapter` lists pools for configured asset pairs using the `reserves` filter
- [ ] Maps `fee_bp`, `reserves` and `id` into `PoolState`, storing the pool id for later use as `externalId`
- [ ] Skips pools with zero reserves
- [ ] Same timeout, abort and error mapping as the other live adapters

## Files or modules to touch

- `apps/web/server/data/adapters/horizon-pools.ts`
- `apps/web/server/data/registry.ts`

## Test expectations

Tests from a recorded `/liquidity_pools` response: reserve parsing, fee mapping, filtering of empty pools, and a quote that matches `constantProductOut` for the same reserves.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
