# Simulator fixtures for calm and stressed markets

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `simulator`, `complexity: medium`

## Context

The fixture backtest replays a single seeded depth path. Strategy comparisons are more useful across market regimes.

## Acceptance criteria

- [ ] Add a `regime` field (`calm`, `normal`, `stressed`) to `BacktestConfigSchema`, default `normal`
- [ ] Each regime sets the depth path's volatility and floor
- [ ] The simulator form exposes it; results say which regime was used
- [ ] `docs/api.md` updated

## Files or modules to touch

- `packages/schemas/src/simulator.ts`
- `apps/web/server/data/services/simulator.ts`
- `apps/web/features/simulator/simulator-view.tsx`
- `docs/api.md`

## Test expectations

API tests: stressed runs have higher average slippage than calm runs for the same config; results stay deterministic per config.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
