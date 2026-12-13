# API

All endpoints live under `/api`. Schemas are in `packages/schemas`; `endpoints.ts` is the source of truth and this page summarizes it. Use `@tidemind/sdk` rather than calling endpoints by hand: it validates every response.

## Access

Every endpoint below needs a signed-in wallet (the `tm_wallet_session` cookie from [wallet sign-in](wallet-sign-in.md)) except `/api/health`, `/api/network` and the `/api/auth/*` endpoints, which are public, and `/api/admin/*`, which checks the admin session. Without a session, a wallet-only endpoint answers `401 UNAUTHORIZED`. The rule lives in `endpointAccess` in `packages/schemas/src/endpoints.ts`; new endpoints are wallet-only unless added to the public list.

## Network

Every endpoint accepts `?network=testnet|mainnet` (default `mainnet`). With `TIDEMIND_DATA_SOURCE=live`, mainnet market endpoints serve live Horizon data and testnet serves fixtures, because testnet has no real markets.

## Envelope

```json
{ "ok": true, "data": { }, "meta": { "requestId": "...", "generatedAt": "2026-12-01T12:00:00.000Z", "source": "fixture", "network": "testnet" } }
```

```json
{ "ok": false, "error": { "code": "VALIDATION_FAILED", "message": "Invalid request body", "requestId": "...", "details": [{ "path": "to", "message": "From and to assets must differ" }] } }
```

`meta.source` is `live` for real Stellar data and `fixture` for synthetic data. The UI shows a "Live data" badge or a "Mock data" badge accordingly.

Fields that cannot be measured are `null`, never estimated: in live mode `volume24hUsd` is reported per pair (Horizon does not split volume by venue), so per-pool and per-venue volume are `null`. `depthTrend` holds the real samples collected so far (1 to 96 points) in live mode and 24 synthetic hourly points for fixtures.

## Error codes

Codes are stable. Clients branch on them, so they are never renamed; new codes are appended.

| Code | HTTP | Meaning |
| --- | --- | --- |
| `BAD_REQUEST` | 400 | Body is not valid JSON |
| `VALIDATION_FAILED` | 422 | Query or body failed its schema; `details` lists each problem |
| `NOT_FOUND` | 404 | Unknown asset, pair or venue |
| `METHOD_NOT_ALLOWED` | 405 | Wrong HTTP method |
| `RATE_LIMITED` | 429 | Too many requests; `retryAfterSeconds` and a `Retry-After` header say when to retry |
| `UPSTREAM_UNAVAILABLE` | 502 | Live market data could not be loaded from Horizon at all. Partial failures instead mark the affected venue `degraded` |
| `AI_UNAVAILABLE` | 503 | Reserved; AI failures normally return a template fallback instead |
| `INTERNAL_ERROR` | 500 | Bug on our side, including output that failed the response schema |
| `UNAUTHORIZED` | 401 | No valid wallet session (app endpoints) or admin session (admin endpoints), or a sign-in signature that does not verify |
| `FORBIDDEN` | 403 | Signed in, but the role is too low, the request is cross-site, or a temporary password must be changed first |
| `CONFLICT` | 409 | The change clashes with existing state, for example a duplicate admin email |
| `NOT_CONFIGURED` | 503 | The feature needs configuration that is missing, for example the admin console, or wallet sign-in in production, without a database, or swaps while `SWAPS_ENABLED` is off. Also returned by every endpoint when the server environment is invalid; the message names the settings to fix, never their values |
| `TRANSACTION_FAILED` | 422 | Stellar rejected a submitted swap. `message` says why in plain words; `details` carries Horizon's result codes. Nothing was swapped |

The SDK adds client-only codes: `NETWORK_ERROR`, `INVALID_RESPONSE`, `ABORTED`.

## Endpoints

| Method | Path | Input | Returns |
| --- | --- | --- | --- |
| POST | `/api/auth/wallet/challenge` | `{ address, network? }` | `{ challengeId, message, expiresAt }`: a one-time message for the wallet to sign. Public, same-origin only, 20 per minute per client |
| POST | `/api/auth/wallet/verify` | `{ challengeId, address, signature }` | The new session, and the session cookie. `signature` is the wallet's base64 SEP-53 signature. Public, same-origin only, 20 per minute per client |
| GET | `/api/auth/session` | | `{ session }`: the signed-in wallet, or `null` |
| POST | `/api/auth/signout` | `{}` | Ends the session and clears the cookie |
| GET | `/api/swaps/config` | | Whether swaps are on for this network, the Tidemind fee in bps, the 50 bps cap, executable venues |
| POST | `/api/swaps/prepare` | `{ quote, routeId, deadlineSeconds? }` | Quotes again, runs the account checks and returns every number plus the unsigned transaction (XDR), or `xdr: null` when a check fails. Same-origin only, 20 per minute. See [swaps.md](swaps.md) |
| POST | `/api/swaps/submit` | `{ preparationId, signedXdr }` | Relays the wallet-signed transaction if it is exactly the one prepared for this wallet; returns hash, ledger and the Horizon link. Same-origin only, 20 per minute |
| GET | `/api/health` | | Status, data source, AI provider order, cache kind |
| GET | `/api/network` | `network` | Passphrase, Horizon and RPC URLs (null when not configured) |
| GET | `/api/assets` | | Asset list |
| GET | `/api/venues` | | Venues with status, adapter mode, pool count, TVL, volume, plus `planned`: venues known to Tidemind that this data source cannot serve yet |
| GET | `/api/pools` | `venue?`, `kind?`, `q?`, `sort` (`tvlUsd`, `depthUsd2pct`, `spreadBps`, `volume24hUsd`, `feeBps`), `order` | Pools with depth, spread, fee |
| GET | `/api/market/overview` | | Totals, health distribution, pair health, top gaps, recent alerts |
| GET | `/api/market/depth` | `pair` (`base~quote`) | Cumulative depth curve and depth by venue |
| POST | `/api/routes/quote` | `{ from, to, amount, maxHops?, slippageBps?, venues? }` | Ranked routes with legs, hops, fees, impact, warnings |
| POST | `/api/ai/explain-route` | `{ quote, selectedRouteId }` | Explanation, provenance, inputs used. Rate limited per client |
| GET | `/api/insights` | `severity?`, `kind?` | Detector findings with signals. The six most severe get text from the insight-writer agent (`text.origin: "model"`); the rest, and any the model cannot write, keep template text |
| POST | `/api/simulations` | Backtest config | Summary, series, venue share |
| GET | `/api/quoting` | | Strategies, pairs, default strategy and limits |
| POST | `/api/quoting/simulate` | `{ strategy, limits }` | Simulated position, quote ladder, limit usage, PnL series |

Amounts are decimal strings with up to 7 fractional digits, matching Stellar precision. Analytics values (USD, bps) are numbers.

## Admin

Admin endpoints need a session cookie from `POST /api/admin/auth/login`, and every write must come from the same origin. See [admin.md](admin.md) for roles and the security model.

| Method | Path | Minimum role | Does |
| --- | --- | --- | --- |
| POST | `/api/admin/auth/login` | none | Signs in; sets the session cookie |
| POST | `/api/admin/auth/logout` | none | Ends the session |
| GET | `/api/admin/me` | viewer | The signed-in admin |
| POST | `/api/admin/me/password` | viewer | Changes your password |
| GET | `/api/admin/overview` | viewer | System health and recent activity |
| GET | `/api/admin/venues` | viewer | Venues with adapter status, effective status and override |
| POST | `/api/admin/venues/override` | operator | Sets or clears (`status: null`) a venue override |
| GET | `/api/admin/ai` | viewer | AI settings, providers, cache stats, recent requests |
| POST | `/api/admin/ai/settings` | operator | Pauses or resumes model calls, sets the rate limit |
| POST | `/api/admin/ai/cache/clear` | operator | Empties the explanation cache |
| GET, POST | `/api/admin/users` | owner | Lists admins, or creates one (returns a one-time temporary password) |
| POST | `/api/admin/users/update` | owner | Changes another admin's role or status |
| POST | `/api/admin/users/reset-password` | owner | Issues a new temporary password |
| GET | `/api/admin/audit` | viewer | Audit entries, newest first. `action`, `limit` and `before` for paging |

## Example

```bash
curl -s localhost:3000/api/routes/quote \
  -H 'content-type: application/json' \
  -d '{"from":"usdc","to":"ngnc","amount":"2500"}'
```

## Changing the contract

1. Edit the schema in `packages/schemas` and, for a new endpoint, add it to `endpoints.ts`.
2. Update or add the route handler and its test in `apps/web/test/api`.
3. Update this page.
4. Breaking changes need a note in the PR description.
