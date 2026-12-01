# Aquarius pool adapter from the Aquarius backend API

**Complexity:** High  
**Good first issue:** No  
**Suggested labels:** `venue adapter`, `complexity: high`

## Context

Aquarius publishes a backend API at `https://amm-api.aqua.network/api/external/v2` with an OpenAPI spec, and its mainnet router address in its docs. Pool types are constant product, stable and concentrated. The exact pool endpoint and fee fields were not confirmed during research.

## Acceptance criteria

- [ ] Read the OpenAPI spec and record the pool listing endpoint and fields in `docs/research.md` with links
- [ ] Adapter maps constant product and stable pools into `PoolState`; concentrated pools are skipped with a logged count until issue "Concentrated liquidity pool model" lands
- [ ] Base URL from env, no hardcoded contract ids
- [ ] Degraded status when the API is slow or failing

## Files or modules to touch

- `apps/web/server/data/adapters/aquarius-api.ts`
- `apps/web/server/data/registry.ts`
- `docs/research.md`
- `.env.example`

## Test expectations

Tests from a recorded API response covering both pool types, plus a test that concentrated pools are excluded and counted.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
