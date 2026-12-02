# Aquarius pool adapter from the Aquarius backend API

**Complexity:** High  
**Good first issue:** No  
**Suggested labels:** `venue adapter`, `complexity: high`

## Context

Aquarius publishes a backend API at `https://amm-api.aqua.network/api/external/v2` with an OpenAPI spec, and its mainnet router address in its docs. Pool types are constant product, stable and concentrated. The exact pool endpoint and fee fields were not confirmed during research.

Live mode already reads the SDEX and Classic pools from Horizon and lists Aquarius as a `planned` venue. Follow the pattern in `apps/web/server/data/live/` (a cached fetch on `LiveMarket`, an adapter, registration in `createLiveMarketContext`) and see `docs/extending.md`.

## Acceptance criteria

- [ ] Read the OpenAPI spec and record the pool listing endpoint and fields in `docs/research.md` with links
- [ ] Adapter maps constant product and stable pools into `PoolState`; concentrated pools are skipped with a logged count until issue "Concentrated liquidity pool model" lands
- [ ] Base URL from env, no hardcoded contract ids
- [ ] Degraded status when the API is slow or failing

## Files or modules to touch

- `apps/web/server/data/live/aquarius.ts`
- `apps/web/server/data/live/market.ts`
- `apps/web/server/data/registry.ts` (register it and remove `aquarius` from `plannedVenues`)
- `docs/research.md`
- `.env.example`

## Test expectations

Tests that replay a recorded API response (stored next to `apps/web/test/fixtures/horizon`) through a fetch double, covering both pool types, plus a test that concentrated pools are excluded and counted.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
