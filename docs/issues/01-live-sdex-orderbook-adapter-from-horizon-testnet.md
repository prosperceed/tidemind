# Live SDEX orderbook adapter from Horizon (testnet)

**Complexity:** High  
**Good first issue:** No  
**Suggested labels:** `venue adapter`, `complexity: high`

## Context

Every venue is served by fixture adapters today. The first live adapter should read the Classic orderbook from Horizon's `GET /order_book`, which the research notes confirm, and map it into the `orderbook` variant of `PoolState`. The research notes flag that the docs prose and schema disagree on parameter names (`selling_*` and `buying_*` versus `base_*` and `counter_*`), so confirm against a live testnet call first.

## Acceptance criteria

- [ ] New `HorizonOrderbookAdapter` implements `VenueAdapter` with `mode: "live"` for a configured list of pairs
- [ ] Uses `STELLAR_TESTNET_HORIZON_URL`; mainnet only when `STELLAR_MAINNET_HORIZON_URL` is set
- [ ] Passes the request `AbortSignal` to fetch and times out after 5 s
- [ ] Horizon failures throw `ApiFailure("UPSTREAM_UNAVAILABLE")` and the venue reports `degraded`
- [ ] Selected through a new `TIDEMIND_DATA_SOURCE=testnet` value in `registry.ts`; fixture mode is unchanged
- [ ] Response `meta.source` becomes `mixed` when live and fixture adapters are combined
- [ ] Parameter names confirmed and recorded in `docs/research.md`

## Files or modules to touch

- `apps/web/server/data/adapters/horizon-orderbook.ts`
- `apps/web/server/data/registry.ts`
- `apps/web/server/env.ts`
- `docs/research.md`
- `.env.example`

## Test expectations

Unit tests against a recorded Horizon response stored under `apps/web/test/fixtures/horizon/`: price and amount parsing, best-first ordering, empty book. No network calls in tests.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
