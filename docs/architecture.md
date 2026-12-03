# Architecture

Tidemind is a pnpm monorepo with one Next.js app and a few small packages. The rule that shapes everything: **the UI only talks to the HTTP API, and the API only talks to adapters.** Swapping fixture data for live data changes adapters, not screens.

## Data flow

```mermaid
flowchart LR
  subgraph Browser
    UI[Screens<br/>apps/web/features] --> SDK[@tidemind/sdk<br/>typed client]
    Gate[Wallet gate<br/>sign-in screen] --> UI
    Wallet[Wallet connector<br/>connect, sign message] -. balances, read directly .-> HorizonB[(Horizon)]
    Wallet -. SEP-53 signature .-> Gate
  end

  SDK -- "HTTPS /api/*<br/>Zod-validated envelope" --> Handlers

  subgraph Server [Next.js route handlers]
    Handlers[defineHandler<br/>access rule, validate in, validate out] --> Services
    Handlers --> Auth[Wallet sessions<br/>challenge, verify, cookie]
    Handlers --> Swaps[Swaps<br/>prepare unsigned tx, relay signed tx]
    Swaps --> Horizon[Services<br/>market, routing, insights,<br/>simulator, quoting]
    Handlers --> AI[@tidemind/ai<br/>route-explainer, insight-writer]
    Handlers --> Admin[Admin console<br/>sessions, roles, audit]
    Services --> Snapshot[Market snapshot<br/>per network]
    Admin -. venue overrides, AI kill switch .-> Snapshot
    Snapshot --> Live[Live context<br/>mainnet]
    Snapshot --> Fixture[Fixture context<br/>testnet, offline]
  end

  Live --> Cache[LiveMarket cache<br/>20 to 30 s, stale on error] --> Horizon[(Mainnet Horizon<br/>order_book, liquidity_pools,<br/>trade_aggregations)]
  Fixture --> Fixtures[(@tidemind/fixtures)]
  Live -. open issues .-> Soroban[(Soroban AMMs<br/>Aquarius, Soroswap,<br/>Phoenix, Comet)]
  AI --> Chain[ProviderChain] --> Groq[Groq] & Ollama[Ollama] & Mock[Mock]
  Admin --> DB[(Neon Postgres<br/>@tidemind/db)]
  Auth --> DB
```

## Layers

**Contract: `packages/schemas`.** Every request and response is a Zod schema. `endpoints.ts` lists each endpoint's method, path, query or body schema and response schema. Both the route handlers and the SDK read this file, so a contract change shows up as a type error on both sides.

**Envelope.** Successful responses look like `{ ok: true, data, meta }`, where `meta` carries `requestId`, `generatedAt`, `network` and `source` (`fixture`, `live` or `mixed`). Failures look like `{ ok: false, error: { code, message, requestId, details?, retryAfterSeconds? } }` with stable codes. See [api.md](api.md).

**Access.** App screens and their endpoints need a signed-in wallet. `endpointAccess` in `endpoints.ts` marks each endpoint `public`, `wallet` or `admin`, and `defineHandler` refuses wallet-only calls without a valid `tm_wallet_session` cookie. In the browser, `WalletGate` in the `(app)` layout shows the sign-in screen until the session check passes. See [wallet-sign-in.md](wallet-sign-in.md).

**Route handlers: `apps/web/app/api`.** Each handler is a few lines wrapped in `defineHandler`, which checks access, validates the query or body, assigns a request id, validates the handler's output against the response schema before sending it, and maps thrown `ApiFailure`s to the error envelope. Unexpected errors become `INTERNAL_ERROR` without leaking details.

**Services: `apps/web/server/data/services`.** Pure functions over a `MarketSnapshot`: venue and pool listings, pair health, gap detectors, insights, the backtest and the quoting simulation. They never fetch; the snapshot loader does that once per request.

**Adapters.** `VenueAdapter` lists pools in a normalized `PoolState` shape and prices swaps. `PriceSource` supplies USD reference prices; `VolumeSource` supplies 24-hour volume per pair. `server/data/registry.ts` is the one place that decides which context serves a request:

| `TIDEMIND_DATA_SOURCE` | Mainnet | Testnet |
| --- | --- | --- |
| `live` (default in `.env.example`) | Live context: `HorizonSdexAdapter`, `HorizonClassicPoolAdapter`, `HorizonPriceSource`, `HorizonVolumeSource` | Fixture context (testnet has no real markets) |
| `fixture` | Fixture context | Fixture context |

The fixture context serves six synthetic venues from `@tidemind/fixtures`. The live context serves two real venues and lists the four Soroban AMMs as `planned`; the API returns them so the UI can point contributors at the open issues.

## Live market data

Code lives in `apps/web/server/data/live`.

- **Horizon client** (`horizon-client.ts`): the three read endpoints Tidemind needs plus account balances, each response validated with Zod, each call bounded by a 12 second timeout. Parameter names and units were verified against live Horizon; see [research.md](research.md#10-live-data-verification-2026-12-02).
- **Assets** (`assets.ts`): six mainnet assets with issuers verified by holder count, home domain and, where available, the issuer's `stellar.toml`. Nine tracked pairs.
- **Cache** (`market.ts`): `LiveMarket` caches order books for 20 s, pools for 30 s and volume for 5 minutes, deduplicates in-flight requests, and serves the last good value for up to 15 minutes when Horizon fails. Stale values are flagged, which marks the venue `degraded` and feeds the stale-quotes detector.
- **Order books**: Horizon reports ask amounts in the base asset and bid amounts in the counter asset; bids are converted to base units.
- **Prices** (`prices.ts`): USDC is the $1 anchor. Every other asset is priced through tracked pairs, using the book mid when the spread is under 200 bps and the Classic pool spot price otherwise (thin books such as XLM/NGNC have mids far from any traded price).
- **Volume** (`volumes.ts`): hourly trade aggregations over 24 hours, in the counter asset, converted to USD. Reported per pair; per-pool volume is `null` because Horizon does not split it.
- **Depth trend** (`depth-history.ts`): real depth samples, one every 5 minutes, up to 48, kept in memory. The dashboard says "Collecting" until there are two. Persisting them is an open issue.
- **Warm-up**: at startup, `instrumentation.ts` loads one live snapshot in the background, so the first visitor does not wait on cold Horizon requests.
- **Failure**: if no market can be read, the API answers `UPSTREAM_UNAVAILABLE` rather than an empty market. A partly failing load marks the affected venue `degraded`.

## Admin influence on market data

Admin venue overrides (`venue_overrides`) replace an adapter's status in the snapshot; `offline` removes the venue from routing and listings. The AI kill switch (`app_settings`) makes both agents serve templates. Both are cached for 10 seconds per server instance. See [admin.md](admin.md).

**Pricing math: `apps/web/server/data/pricing`.** Constant product, StableSwap (two coins, rate-normalized), Balancer-style weighted pools and orderbook walking. Phase 3 moves this into `packages/engine` with fixed-point arithmetic.

**Router (fixture grade): `server/data/router/fixture-router.ts`.** Enumerates simple paths up to `maxHops`, prices each with the adapters, then tries two-way splits across paths that share no pool. Routes are ranked by output; each carries fees, impact, minimum received and warnings. This is good enough to make the UI honest and testable, and is replaced by the Phase 3 engine.

**AI: `packages/ai`.** Providers, a fallback chain, a cache, versioned prompts and agents. Only route handlers import it. See [ai.md](ai.md).

**Swaps: `apps/web/server/swaps`.** Quotes again, checks the account, builds an unsigned Classic transaction and relays it once the wallet has signed it. The server never signs. See [swaps.md](swaps.md).

**Server env: `apps/web/server/env.ts`.** Parsed with Zod and cached against the values it read, so when `next dev` reloads `.env`, the market context, AI runtime and wallet store are rebuilt from the new values without a restart.

**Frontend: `apps/web`.** Pages are server components that render a header and one client "view" per screen. Views fetch with `useApiQuery` or `useApiAction`, which wrap the SDK, keep the last good data on screen during refetches and errors, and expose explicit loading, error and offline states. Network choice lives in browser storage and is sent as `?network=`.

## Determinism

Live data is not deterministic, so tests replay recorded mainnet Horizon responses from `apps/web/test/fixtures/horizon` through a fetch double. Fixture data is generated from fixed specs and seeded PRNGs. The same request against the same clock produces the same response, which keeps tests and screenshots stable. Timestamps are relative to request time so the UI looks current, and every response says `source: "fixture"`.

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
| 2. Backend and DB | In-memory AI cache with `ai_cache`; in-memory depth history with stored `depth_snapshots`; scheduled insight generation |
| 3. Engine | Fixture router and pricing with `packages/engine`; Soroban AMM adapters over RPC or venue APIs (SDEX and Classic pools are already live) |
| 4. Contracts | Adds Soroban contracts under `/contracts` |
| 5. Agent and simulator | Quote-advisor agent; ledger replay in `/simulator` behind the existing backtest schema |
