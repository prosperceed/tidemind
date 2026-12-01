# Architecture

Tidemind is a pnpm monorepo with one Next.js app and a few small packages. The rule that shapes everything: **the UI only talks to the HTTP API, and the API only talks to adapters.** Swapping fixture data for live data changes adapters, not screens.

## Data flow

```mermaid
flowchart LR
  subgraph Browser
    UI[Screens<br/>apps/web/features] --> SDK[@tidemind/sdk<br/>typed client]
    Wallet[Wallet connector<br/>read-only] -.public key stays in browser.- UI
  end

  SDK -- "HTTPS /api/*<br/>Zod-validated envelope" --> Handlers

  subgraph Server [Next.js route handlers]
    Handlers[defineHandler<br/>validate in, validate out] --> Services[Services<br/>market, routing, insights,<br/>simulator, quoting]
    Handlers --> AI[@tidemind/ai<br/>route-explainer]
    Services --> Snapshot[Market snapshot]
    Snapshot --> Adapters[VenueAdapter x6<br/>PriceSource]
  end

  Adapters --> Fixtures[(@tidemind/fixtures<br/>Phase 1)]
  Adapters -. Phase 3 .-> Stellar[(Horizon / RPC /<br/>venue contracts)]
  AI --> Chain[ProviderChain] --> Groq[Groq] & Ollama[Ollama] & Mock[Mock]
  AI --> Cache[(AiCache<br/>memory, then ai_cache table)]
  Services -. Phase 2 .-> DB[(Neon Postgres<br/>@tidemind/db)]
```

## Layers

**Contract: `packages/schemas`.** Every request and response is a Zod schema. `endpoints.ts` lists each endpoint's method, path, query or body schema and response schema. Both the route handlers and the SDK read this file, so a contract change shows up as a type error on both sides.

**Envelope.** Successful responses look like `{ ok: true, data, meta }`, where `meta` carries `requestId`, `generatedAt`, `network` and `source` (`fixture`, `live` or `mixed`). Failures look like `{ ok: false, error: { code, message, requestId, details?, retryAfterSeconds? } }` with stable codes. See [api.md](api.md).

**Route handlers: `apps/web/app/api`.** Each handler is a few lines wrapped in `defineHandler`, which validates the query or body, assigns a request id, validates the handler's output against the response schema before sending it, and maps thrown `ApiFailure`s to the error envelope. Unexpected errors become `INTERNAL_ERROR` without leaking details.

**Services: `apps/web/server/data/services`.** Pure functions over a `MarketSnapshot`: venue and pool listings, pair health, gap detectors, insights, the backtest and the quoting simulation. They never fetch; the snapshot loader does that once per request.

**Adapters: `apps/web/server/data/adapters`.** `VenueAdapter` lists pools in a normalized `PoolState` shape and prices swaps. `PriceSource` supplies USD reference prices. `registry.ts` is the one place that decides which adapters run. Phase 1 registers six fixture venue adapters and a fixture price source.

**Pricing math: `apps/web/server/data/pricing`.** Constant product, StableSwap (two coins, rate-normalized), Balancer-style weighted pools and orderbook walking. Phase 3 moves this into `packages/engine` with fixed-point arithmetic.

**Router (fixture grade): `server/data/router/fixture-router.ts`.** Enumerates simple paths up to `maxHops`, prices each with the adapters, then tries two-way splits across paths that share no pool. Routes are ranked by output; each carries fees, impact, minimum received and warnings. This is good enough to make the UI honest and testable, and is replaced by the Phase 3 engine.

**AI: `packages/ai`.** Providers, a fallback chain, a cache, versioned prompts and agents. Only route handlers import it. See [ai.md](ai.md).

**Frontend: `apps/web`.** Pages are server components that render a header and one client "view" per screen. Views fetch with `useApiQuery` or `useApiAction`, which wrap the SDK, keep the last good data on screen during refetches and errors, and expose explicit loading, error and offline states. Network choice lives in browser storage and is sent as `?network=`.

## Determinism

Fixture data is generated from fixed specs and seeded PRNGs. The same request against the same clock produces the same response, which keeps tests and screenshots stable. Timestamps are relative to request time so the UI looks current, and every response says `source: "fixture"`.

## Pair health score

`healthScore` in `server/data/services/pairs.ts` blends three terms, each scaled 0 to 100:

| Term | Weight | Scale |
| --- | --- | --- |
| Depth within 2% of mid | 50% | log10 over $1 to $10M |
| Best spread across venues | 30% | 0 bps = 100, 200 bps = 0 |
| Venue count | 20% | 4 or more venues = 100 |

70 and above is healthy, 50 to 70 thin, below 50 critical.

## Gap detectors

Classical threshold detectors in `server/data/services/detectors.ts`, versioned as `1.0.0`:

| Detector | Fires when | High severity when |
| --- | --- | --- |
| thin-depth | depth within 2% under $10k | under $3k |
| wide-spread | best spread over 60 bps | over 150 bps |
| venue-divergence | mid prices on two venues more than 30 bps apart | over 80 bps |
| stale-quotes | a venue's data older than 30 min | 45 min or older |

The AI layer never decides whether something is a gap; it only writes text for findings these detectors produce.

## Phase boundaries

| Phase | Replaces |
| --- | --- |
| 2. Backend and DB | In-memory AI cache with `ai_cache`, fixture snapshots with stored `depth_snapshots`, scheduled insight generation |
| 3. Engine | Fixture router and pricing with `packages/engine`; fixture adapters with Horizon, RPC and venue adapters |
| 4. Contracts | Adds Soroban contracts under `/contracts` |
| 5. Agent and simulator | Quote-advisor agent; ledger replay in `/simulator` behind the existing backtest schema |
