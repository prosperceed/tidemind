# Roadmap

Tidemind is built in phases. Each phase ends with a working, tested state and a short report.

## Phase 1: Frontend and API contract (done)

- Eight screens: landing, dashboard, route explorer, venues and pools, simulator, quoting console, insights, settings
- Full API contract as shared Zod schemas, typed route handlers, typed SDK
- Fixture data served through `VenueAdapter` and `PriceSource`, labelled as mock data everywhere
- `packages/ai` with Groq, Ollama and mock providers, provider chain, cache, versioned prompt, route-explainer agent and evals
- Read-only wallet connect through Freighter (Varial)
- Drizzle schema and SQL migrations, seed script
- Research notes, docs, CI, contributor issues

## Partly live (2026-12-02)

Ahead of the phase plan, parts of Phases 2 and 3 now run on real data:

- Live mainnet market data from Horizon: SDEX order books and Classic pools for 9 pairs, real USD prices, 24-hour volume, real depth samples (see [architecture.md](architecture.md#live-market-data))
- The insight-writer agent writes up live detector findings; both agents honor the admin kill switch and log their calls
- Admin console with roles, audit log, venue overrides and AI controls (see [admin.md](admin.md))
- Read-only wallet balances in Settings, read in the browser from Horizon
- Wallet sign-in (2026-12-03): the app opens only for a signed-in wallet; sessions and wallet profiles stored in Postgres (see [wallet-sign-in.md](wallet-sign-in.md))
- Swaps (2026-12-03): SDEX and Classic pool routes execute from the Route Explorer as wallet-signed path payments, with an optional capped fee; the `swap-router` Soroban contract with a capped deployer fee (see [swaps.md](swaps.md))

Left on purpose for contributors, each with an [open issue](https://github.com/prosperceed/tidemind/issues): live Soroban AMM adapters (Aquarius, Soroswap, Phoenix, Comet), persisting depth history, swap-router adapters and Soroban swap execution, and the items below.

## Phase 2: Backend and database

- Neon wired in; `ai_cache` replaces the in-memory cache
- Scheduled jobs: depth snapshots into `depth_snapshots`, detector runs, insight-writer agent ahead of page views
- Shared rate limit store
- Saved routes per signed-in wallet (wallet profiles are done)

## Phase 3: Routing and pricing engine

- `packages/engine` with fixed-point math and an optimizer for splits across more than two paths
- Live adapters for Soroban AMMs over RPC or venue APIs (Soroswap, Aquarius, Phoenix, Comet), behind the existing interfaces. Horizon orderbook and Classic pools are done
- Independent price source for sanity checks

## Phase 4: Soroban contracts (first contracts done)

- Done: `venue-registry` (admin-curated venue allowlist), `risk-guard` (owner-only risk limits, kill switch, open `check_quote`), and the `tidemind-math` fixed-point library, all unit-tested; CI builds the wasm with Stellar CLI 30. See [contracts/README.md](../contracts/README.md)
- Next: testnet deployment script, TypeScript bindings, and wiring `routable_venues` and `check_quote` into the app
- Any contract that executes swaps waits for confirmed venue interfaces and an external review

## Phase 5: Quoting agent and simulator

- `quote-advisor` agent proposing parameters inside user limits
- Ledger replay from exported history (Galexie or Hubble) behind the existing backtest schema
- Strategy comparison reports

## Phase 6: Polish and Drips Wave submission

- Accessibility and performance audit, more locales, docs pass
- Re-read the Drips Wave docs, open the issue backlog with complexity labels, apply
