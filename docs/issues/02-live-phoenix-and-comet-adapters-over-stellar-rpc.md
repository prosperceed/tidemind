# Live Phoenix and Comet adapters over Stellar RPC

**Complexity:** High  
**Good first issue:** No  
**Suggested labels:** `venue adapter`, `live data`, `complexity: high`

## Context

Live mode reads the SDEX and Classic pools from Horizon. Phoenix and Comet are Soroban AMMs without a documented public HTTP API (see `docs/research.md`, section 4), so their pools must be read from contract state over Stellar RPC. Both are listed as `planned` venues today and shown on the Venues page as contributor opportunities.

## Acceptance criteria

- [ ] Confirm each venue's pool contract interface and the factory or registry used to discover pools from its own repository, and record it with links in `docs/research.md`
- [ ] A small RPC client (`getLedgerEntries` or `simulateTransaction` for read-only calls) with Zod parsing and a timeout; the mainnet RPC URL comes from `STELLAR_MAINNET_RPC_URL`
- [ ] Phoenix XYK pools map to `constant-product`, Phoenix stable pools to `stable`, Comet pools to `weighted`, for the tracked pairs where pools exist
- [ ] Adapters registered in `createLiveMarketContext`, removed from `plannedVenues`, and skipped with a clear log line when no RPC URL is configured
- [ ] No contract id is hardcoded without a cited source

## Files or modules to touch

- `apps/web/server/data/live/` (new RPC client and adapters)
- `apps/web/server/data/registry.ts`
- `docs/research.md`, `docs/architecture.md`, `.env.example`

## Test expectations

Replay recorded RPC responses from `apps/web/test/fixtures/` through a fetch double, as `test/live-helpers.ts` does for Horizon: reserve and weight decoding, a quote that matches the pool math for known reserves, and degraded status when one pool fails.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds. Read-only contract calls only.
