# Roadmap

Tidemind is built in phases. Each phase ends with a working, tested state and a short report.

## Phase 1: Frontend and API contract (done)

- Eight screens: landing, dashboard, route explorer, venues and pools, simulator, quoting console, insights, settings
- Full API contract as shared Zod schemas, typed route handlers, typed SDK
- Fixture data served through `VenueAdapter` and `PriceSource`, labelled as mock data everywhere
- `packages/ai` with Groq, Ollama and mock providers, provider chain, cache, versioned prompt, route-explainer agent and evals
- Read-only wallet connect through Freighter (Varial)
- Drizzle schema and SQL migrations, seed script
- Research notes, docs, CI, issue drafts

## Phase 2: Backend and database

- Neon wired in; `ai_cache` replaces the in-memory cache
- Scheduled jobs: depth snapshots, detector runs, insight-writer agent
- Shared rate limit store
- Saved routes and wallet profiles (public keys only)

## Phase 3: Routing and pricing engine

- `packages/engine` with fixed-point math and an optimizer for splits across more than two paths
- Live adapters: Horizon orderbook and Classic pools, Soroban AMMs over RPC (Soroswap, Aquarius, Phoenix, Comet), behind the existing interfaces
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
