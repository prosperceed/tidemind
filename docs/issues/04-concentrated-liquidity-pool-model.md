# Concentrated liquidity pool model

**Complexity:** High  
**Good first issue:** No  
**Suggested labels:** `pricing`, `complexity: high`

## Context

`PoolModelSchema` already includes `concentrated`, but `PoolState` excludes it because there is no swap math yet. Aquarius has concentrated pools and the Soroswap aggregator lists SushiSwap V3.

## Acceptance criteria

- [ ] Add a `concentrated` variant to `PoolState` with ticks or ranges and current price
- [ ] Implement swap math across ticks in `server/data/pricing/` and wire it into `quotePool`, `poolMidPrice` and `poolDepthSides`
- [ ] Document the model and its limits in `docs/architecture.md`

## Files or modules to touch

- `apps/web/server/data/types.ts`
- `apps/web/server/data/pricing/`
- `docs/architecture.md`

## Test expectations

Unit tests: a swap inside one range matches constant product on virtual reserves, a swap crossing two ranges, and a swap that exhausts liquidity.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
