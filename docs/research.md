# Research notes

These notes record what we confirmed before building Tidemind, where each fact came from, and what we could not confirm. Everything here was read on 2026-12-01. Docs change, so re-check anything marked as a dependency before relying on it in a later phase.

Rule for the codebase: if a fact is listed as **unconfirmed** below, the code that depends on it sits behind an adapter and is not hardcoded.

## 1. Stellar Classic: SDEX, liquidity pools, path payments

**SDEX orderbook.** Offers are stored as sell orders and matched by price-time priority. The docs note that some pairs have a thin or empty book, and that path payments exist for that case.
Source: https://developers.stellar.org/docs/learn/fundamentals/liquidity-on-stellar-sdex-liquidity-pools

**Classic liquidity pools.** Constant product pools (`x * y = k`). The fee is 30 bps (0.30%), charged on the amount bought from the pool. Pool shares are not transferable, and a pool trustline costs two base reserves.
Source: same page as above.

**Path payments.** `PathPaymentStrictSend` fixes the amount sent; `PathPaymentStrictReceive` fixes the amount received. Both cross the SDEX and/or liquidity pools. Intermediate offers cannot come from the source account. A destination minimum (or send maximum) makes the operation fail instead of filling at a bad price.
Source: https://developers.stellar.org/docs/build/guides/transactions/path-payments

**Path length.** The operations reference says Stellar "only considers paths of length 5 or shorter" (error `TOO_FEW_OFFERS`). **Unconfirmed:** whether 5 counts hops or intermediate assets. Tidemind keeps `maxHops` as configuration rather than a constant.
Source: https://developers.stellar.org/docs/learn/fundamentals/transactions/list-of-operations

What this means for Tidemind: the Classic network already routes across the SDEX and Classic pools inside a single path payment. Our router adds the Soroban AMMs, which Classic path payments cannot reach, and splits an order across venues.

## 2. Data access: Horizon and Stellar RPC

**Horizon status.** The data APIs page carries a warning that Horizon is nearing end-of-life and will be deprecated in favour of Stellar RPC and the Portfolio APIs, with no new feature development. For full history it points to Hubble and Galexie instead of Horizon.
Sources: https://developers.stellar.org/docs/data/apis , https://developers.stellar.org/docs/data/analytics/hubble , https://developers.stellar.org/docs/data/indexers/build-your-own/galexie

Design consequence: Horizon is used only behind a `PriceSource` / `VenueAdapter`, so it can be swapped for RPC, Portfolio APIs or an indexer without touching the UI. The simulator's ledger replay is designed around exported ledger data (Galexie or Hubble), not Horizon pagination.

**Horizon endpoints we expect to use** (all confirmed to exist):

| Purpose | Endpoint | Key params |
| --- | --- | --- |
| Orderbook | `GET /order_book` | `selling_asset_type`, `selling_asset_code`, `selling_asset_issuer`, `buying_asset_*`, `limit` (1 to 200, default 20) |
| Pools | `GET /liquidity_pools` | `reserves` (comma-separated `CODE:ISSUER`), `account`, `cursor`, `order`, `limit` |
| One pool | `GET /liquidity_pools/{id}` | sub-paths for effects, trades, operations |
| Paths | `GET /paths/strict-send`, `GET /paths/strict-receive` | `source_asset_*`, `source_amount`, and one of `destination_account` / `destination_assets` |
| Trades | `GET /trades` | |
| Candles and volume | `GET /trade_aggregations` | `base_asset_*`, `counter_asset_*`, `resolution` (ms: 60000, 300000, 900000, 3600000, 86400000, 604800000), `start_time`, `end_time`, `limit` (confirmed, see section 10) |

Pool records include `id`, `fee_bp`, `type` (`constant_product`), `total_shares`, `total_trustlines` and `reserves`. Orderbook levels include `price`, `price_r` and `amount`.

**Resolved:** the orderbook endpoint takes `selling_*` / `buying_*` (confirmed against live mainnet Horizon). The amount units differ from the docs; see section 10.

Sources: https://developers.stellar.org/docs/data/apis/horizon/api-reference/retrieve-an-order-book , https://developers.stellar.org/docs/data/apis/horizon/api-reference/list-liquidity-pools , https://developers.stellar.org/docs/data/apis/horizon/api-reference/list-strict-send-payment-paths , https://developers.stellar.org/docs/data/apis/horizon/api-reference/aggregations/trade-aggregations

**Stellar RPC methods:** `getEvents`, `getFeeStats`, `getHealth`, `getLatestLedger`, `getLedgerEntries`, `getLedgers`, `getNetwork`, `getTransaction`, `getTransactions`, `getVersionInfo`, `queryEvents` (beta), `sendTransaction`, `simulateTransaction`. Retention is configurable and about 7 days by default, so RPC alone is not a backtest data source.
Sources: https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods , https://developers.stellar.org/docs/data/apis/rpc

**Networks**

| | Testnet | Mainnet |
| --- | --- | --- |
| Horizon | `https://horizon-testnet.stellar.org` | third-party providers |
| RPC | `https://soroban-testnet.stellar.org` | third-party providers only |
| Friendbot | `https://friendbot.stellar.org` | n/a |
| Passphrase | `Test SDF Network ; September 2015` | `Public Global Stellar Network ; September 2015` |

Testnet resets 2 to 4 times a year. Mainnet endpoints are therefore env configuration with no defaults.
Source: https://developers.stellar.org/docs/networks

## 3. Soroban

The Soroban Rust SDK is a crate plus CLI. crates.io lists `soroban-sdk` 30.0.0 as the latest stable release (published 2026-11-24, `rust_version` 1.91.0). Contracts build with `stellar contract build` for `wasm32v1-none`. Soroban includes a built-in Stellar Asset Contract (SAC) that wraps classic assets and trustlines.
Sources: https://developers.stellar.org/docs/build/smart-contracts/overview , https://crates.io/api/v1/crates/soroban-sdk , https://docs.rs/soroban-sdk , https://developers.stellar.org/docs/tokens/stellar-asset-contract

Verified in the `soroban-sdk` 30.0.0 crate source: events are declared with `#[contractevent]` (optional fixed `topics = [...]`, `#[topic]` fields) and emitted with `.publish(&env)`; contracts take constructor arguments through `__constructor`, and tests register them with `env.register(Contract, (args,))`. The SDK's build script refuses wasm builds unless `STELLAR_CLI_VERSION` reports CLI 30 or newer, because the CLI shakes the contract spec during `stellar contract build`; plain `cargo build` for wasm is not supported with SDK 30. Latest CLI release seen: v30.0.1 (https://github.com/stellar/stellar-cli/releases).

The JS SDK is `@stellar/stellar-sdk` (17.4.0 on npm). Horizon is reached through `Horizon.Server`. **Unconfirmed:** the exact RPC client export name; check the SDK types before Phase 3.
Source: https://developers.stellar.org/docs/tools/sdks/client-sdks

## 4. Soroban AMM venues

| Venue | Model | Fee | Public API | Contract addresses |
| --- | --- | --- | --- | --- |
| Soroswap | Uniswap V2 style constant product, plus an aggregator | 0.30%, hardcoded | Yes, needs a key | Not found on a fetched page |
| Aquarius | Constant product, stable and concentrated pools | Per pool, tiers unconfirmed | Yes | Router published |
| Phoenix | XYK pool, stable pool, multihop contract | Unconfirmed | None documented | Unconfirmed |
| Comet | Balancer-style weighted pools | Unconfirmed | None documented | Unconfirmed |

**Soroswap.** AMM is "a Rust implementation of the UniswapV2 design on Soroban". The aggregator quotes Soroswap, Aquarius, SushiSwap V3, Comet and SDEX and splits trades. API base `https://api.soroswap.finance`, network chosen with `?network=mainnet|testnet`. It requires `Authorization: Bearer sk_...` (free plan 1 request/s). Quotes are `POST /quote`; `GET /protocols` lists supported protocols.
Sources: https://docs.soroswap.finance/ , https://docs.soroswap.finance/amm/how-it-works.md , https://docs.soroswap.finance/aggregator/supported-amms.md

Because the Soroswap API needs a key, it cannot be a default data source (the repo must run with no hosted keys). It fits as an optional adapter and as a benchmark for our own router.

**Aquarius.** Soroban AMM governed by AQUA holders. Backend API at `https://amm-api.aqua.network/api/external/v2`, OpenAPI at `https://amm-api.aqua.network/api/schema/redoc/`. Mainnet router: `CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK`. Pools are discovered through the router's `get_pools` or the backend `/pools/` endpoint. **Unconfirmed:** the exact path-finding endpoint and fee tiers.
Sources: https://docs.aqua.network/ , https://docs.aqua.network/developers/reference/addresses-and-networks.md , https://docs.aqua.network/developers/reference/router-and-pool-contracts.md

**Phoenix.** The docs domain `docs.phoenix-hub.io` did not resolve. The contracts repo lists `factory`, `multihop`, `pool`, `pool_blended`, `pool_stable`, `stake`, `token`, `trader`, `vesting`. The architecture doc calls the pool XYK. No public HTTP API is documented, so an adapter would read contract state over RPC.
Sources: https://phoenix-hub.io , https://github.com/Phoenix-Protocol-Group/phoenix-contracts , https://github.com/Phoenix-Protocol-Group/phoenix-contracts/blob/main/docs/architecture.md

**Comet.** Weighted (Balancer-style) pools, per Soroswap's venue list. The contracts repo (AGPL-3.0) has no math, fee or address documentation in its README. Weights, fees and addresses are **unconfirmed**.
Sources: https://github.com/CometDEX/comet-contracts-v1 , https://docs.soroswap.finance/aggregator/supported-amms.md

DefiLlama's Stellar chain page returned 403, so we have no independent TVL ranking of venues.

**Consequence for Phase 1:** no contract address or pool ID appears in fixtures. Fixture pools carry synthetic IDs prefixed `fixture-` and are labelled as mock data everywhere.

## 5. Wallets

**Freighter is now Varial.** `docs.freighter.app` redirects to `docs.varialwallet.com`, which says the wallet was renamed. The new SDK is `@stellar/varial-sdk` (7.0.0). `@stellar/freighter-api` is frozen at 6.0.1 and existing integrations keep working. New methods such as `disconnect()` exist only in the Varial SDK.
Sources: https://docs.varialwallet.com/ , https://docs.varialwallet.com/extension-varial-sdk/installation.md

**Stellar Wallets Kit.** Now published on JSR as `@creit-tech/stellar-wallets-kit`; the npm package `@creit.tech/stellar-wallets-kit` (2.8.0) is kept for compatibility. API: `StellarWalletsKit.init({ modules: defaultModules() })`, `getAddress()`, `signTransaction()`. Supports xBull, Albedo, Varial, Rabet, WalletConnect, Lobstr, Hana, Hot Wallet, Klever and hardware wallets. It pulls in WalletConnect, Ledger and Trezor dependencies.
Sources: https://stellarwalletskit.dev/ , https://stellarwalletskit.dev/installation.html , https://stellarwalletskit.dev/how-to/init.html , https://github.com/Creit-Tech/Stellar-Wallets-Kit

**Decision for Phase 1:** read-only connect through `@stellar/varial-sdk` (the maintained successor of the Freighter API), loaded on demand behind a `WalletConnector` interface. Stellar Wallets Kit is a drafted follow-up issue, because its dependency weight deserves its own review. No signing in Phase 1.

## 6. Groq

**Endpoint.** OpenAI-compatible at `https://api.groq.com/openai/v1`, `Authorization: Bearer <key>`. Unsupported params return 400: `logprobs`, `logit_bias`, `top_logprobs`, `messages[].name`; `n` must be 1. A temperature of 0 is converted to `1e-8`.
Source: https://console.groq.com/docs/openai

**Models.** Production: `llama-3.1-8b-instant`, `llama-3.3-70b-versatile`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b` and two Whisper models. The deprecations page schedules both Llama models for shutdown on 2026-08-16 (replacements: `openai/gpt-oss-20b` and `openai/gpt-oss-120b`), which conflicts with the models page. We do not hardcode any of them. `.env.example` suggests `openai/gpt-oss-20b` for `GROQ_MODEL_FAST` and `openai/gpt-oss-120b` for `GROQ_MODEL_REASONING`, both production and both strict-structured-output capable.
Sources: https://console.groq.com/docs/models , https://console.groq.com/docs/deprecations

**Structured output.** `response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }`. Strict mode uses constrained decoding and requires every property in `required` and `additionalProperties: false` on every object. Strict-capable: `openai/gpt-oss-20b`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `meta-models/muse-spark-open`. Structured outputs do not work with streaming or tool use. JSON object mode exists for other models.
Source: https://console.groq.com/docs/structured-outputs

**Rate limits.** RPM, RPD, TPM, TPD (and audio and input/output token variants), applied per organization and per model. Headers: `retry-after` (on 429 only), `x-ratelimit-limit-requests`, `x-ratelimit-limit-tokens`, `x-ratelimit-remaining-requests`, `x-ratelimit-remaining-tokens`, `x-ratelimit-reset-requests`, `x-ratelimit-reset-tokens`. The docs page and the models page disagree on figures, and free-tier figures did not render. The console limits page is the source of truth: https://console.groq.com/settings/limits
Source: https://console.groq.com/docs/rate-limits

**Errors.** 429 rate limited, 498 flex capacity exceeded, 499 cancelled, 500/502/503 retryable. Body shape `{ "error": { "message", "type" } }`.
Source: https://console.groq.com/docs/errors

## 7. Ollama (local provider)

`POST /api/chat` with `model`, `messages`, `stream: false`, `format` (either `"json"` or a JSON schema) and `options.temperature`. The non-streaming response has `message.content`, `done`, `prompt_eval_count` and `eval_count`. Examples use `http://localhost:11434`; we keep the base URL in env. An OpenAI-compatible `/v1/chat/completions` also exists.
Sources: https://github.com/ollama/ollama/blob/main/docs/api.md , https://ollama.com/blog/structured-outputs , https://docs.ollama.com/openai

## 8. Drips Wave

Read from https://docs.drips.network/wave and its maintainer, points and terms pages.

- **Approval** is at the discretion of program organizers (terms 3.1). Repos are synced and applied for through the Drips Wave GitHub App. A rejected repo can only appeal, first after 2 weeks, at most 3 times, and only after substantive change. There is no published checklist, which is why this repo aims for clarity on every axis maintainers are rated on.
  Source: https://docs.drips.network/wave/maintainers/participating-in-a-wave/
- **Labels and points.** The `Stellar Wave` label marks issues, and only works on approved repos. Complexity is set in the Drips dashboard: Trivial 100, Medium 150, High 200 points. An issue added via label defaults to Trivial. The maintainer has the final say on complexity.
  Sources: https://docs.drips.network/wave/points-and-rewards/ , https://docs.drips.network/wave/maintainers/participating-in-a-wave/
- **Budgets.** Optional per-repo and per-org point caps; over-budget labels are removed by a bot. Budgets reset per Wave; unresolved issues carry over.
  Source: https://docs.drips.network/wave/maintainers/points-budgets/
- **Cadence.** A Wave typically runs one week each month. Maintainers should check the dashboard daily during a Wave and spend time scoping issues beforehand. Issues must be marked resolved before the Wave ends to award points.
- **Ratings.** Within 14 days of an issue closing, contributors rate maintainers on communication quality, issue clarity, repo code quality and timeliness. Maintainers rate contributors on communication, code quality, timeliness and problem solving.
- **Contributor rules.** KYC before applying; apply then wait for assignment before coding; max 15 pending applications and 4 assignments per org per Wave; link PRs with `Closes #N`. Low-effort PRs, untested LLM-generated contributions and multiple accounts are prohibited (terms s.6).
- **Licensing.** Contributions stay with the contributor under the repo's open-source license (terms s.13).

Not read: the contributor FAQ, withdrawal and applicant-metrics pages. Re-read the whole section before submission (Phase 6).

How the repo applies this: GitHub issues carry a `complexity: trivial`, `complexity: medium` or `complexity: high` label to match the dashboard, every issue has acceptance criteria and test expectations, `CONTRIBUTING.md` asks contributors to wait for assignment and link PRs with `Closes #N`, and the review turnaround is 48 hours.

## 9. Next.js 16 (read from the bundled docs)

The repo pins Next.js 16.4.6. We read `node_modules/next/dist/docs` rather than relying on memory. Relevant points:

- `cacheComponents: true` and `partialPrefetching: true` are the recommended defaults. Uncached or runtime data must sit inside `<Suspense>`. `GET` route handlers follow the same prerender model; reading `request.url` or headers makes them request-time.
- Middleware is now `proxy.ts`, exporting `proxy` or a default function.
- `experimental.useOffline` enables connectivity detection and the `useOffline` hook from `next/offline`.
- `catchError` from `next/error` builds component-level error boundaries with `retry()`.
- `next build` type-checks with the project-local `tsc` CLI by default, which supports TypeScript 6 and 7.
- Turbopack transpiles pnpm workspace packages automatically.
- Tailwind v4 runs through the `@tailwindcss/turbopack` loader configured in `turbopack.rules`.

**Version note.** TypeScript 7.0.2 is the npm `latest`, but `typescript-eslint` 8.74 (used by `eslint-config-next`) supports only `>=4.8.4 <6.1.0`. The repo pins TypeScript 6.0.3 until typescript-eslint supports 7.

## 10. Live data verification (2026-12-02)

Before turning on live market data we checked every fact against live Horizon instead of relying on docs alone.

**Which mainnet Horizon.** `https://horizon.stellar.org` answers (Horizon 30.0.1), but Stellar's docs do not list it as a supported mainnet endpoint; they say SDF runs Horizon for testnet and futurenet, and list third-party providers for mainnet "for development, testing, and production". The default is LOBSTR's public Horizon from that list, `https://horizon.stellar.lobstr.co`, configurable through `STELLAR_MAINNET_HORIZON_URL`. It returned the same ledger and order books as `horizon.stellar.org`. It rejects Python's default `Python-urllib` User-Agent with 403 but accepts Node's fetch; the client sends `tidemind (+repo URL)`, which identifies the project and never the user.
Source: https://developers.stellar.org/docs/data/apis/horizon/providers

**Assets and issuers.** For each code we listed every issuer with `/assets?asset_code=`, took the one with by far the most holders, and confirmed it through the issuer account's `home_domain`:

| Asset | Issuer | Holders | Confirmed by |
| --- | --- | --- | --- |
| USDC | `GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN` | 2.6M | home_domain circle.com |
| EURC | `GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2` | 57k | home_domain circle.com |
| AQUA | `GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA` | 192k | home_domain aqua.network |
| ARST | `GCSAZVWXZKWS4XS223M5F54H2B6XPIIXZZGP7KEAIU6YSL5HDRGCI3DG` | 329k | issuer stellar.toml at pubnet-sep.latamex.com |
| NGNC | `GASBV6W7GGED66MXEVC7YZHTWWYMSVYEY35USF2HJZBLABLYIFQGXZY6` | 6.5k | issuer stellar.toml at ngnc.online |

BLND's leading issuer has no home domain and its liquidity is mostly on Soroban, so it is not tracked live.

**Order book amounts.** The docs' Order Book object page says both bid and ask `amount` are in the counter asset. Comparing mirrored books (XLM/USDC against USDC/XLM) shows otherwise: each amount is in the asset the offer sells, so **asks are in the base asset and bids are in the counter asset**. Price is counter per base on both sides, as documented. The SDEX adapter converts bids to base units (amount divided by price).
Source: https://developers.stellar.org/docs/data/apis/horizon/api-reference/aggregations/order-books/object.md

**Liquidity pools.** `/liquidity_pools?reserves=A,B` returns reserves in Horizon's own asset order, so reserves are matched by asset string, never by position. All tracked pairs have one constant-product pool with `fee_bp` 30.

**Trade aggregations.** Parameters confirmed (table in section 2). Volumes cover all trades on the pair, SDEX and Classic pools together, so volume is reported per pair and per-pool volume is `null`. On the day of the check, XLM/USDC traded about $1.0M across 56,138 trades in 24 hours.

**Testnet has no market.** On testnet, the most-held USDC had 800 holders and its XLM/USDC book had 0 bids and 6 asks. Testnet therefore keeps the labelled fixtures; live data is mainnet only.

**What the live data shows.** The first live snapshot confirmed Tidemind's premise: XLM/USDC had a 7.9 bps spread and about $282k within 2% of mid, while USDC/NGNC had 2 bids, a spread near 13,800 bps and almost no depth within 2%, and USDC/ARST was priced about 19,000 bps apart between the SDEX and its Classic pool.


## 11. Wallet sign-in (2026-12-03)

**SEP-53, Sign and Verify Messages** (Final, version 1.0.0). A message is signed as an Ed25519 signature over `SHA-256("Stellar Signed Message:\n" + message)`, with the message UTF-8 encoded. The prefix keeps a message signature from ever being valid for a transaction. The SEP notes that holding a key does not prove control of a multi-signer account. Tidemind's verifier passes the SEP's published test vectors (`apps/web/test/unit/wallet-signature.test.ts`).
Source: https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md

**Freighter (Varial) `signMessage`.** `signMessage(message, { address })` returns `{ signedMessage, signerAddress, error? }`; the docs say it follows SEP-53 and returns a base64 Ed25519 signature. The installed `@stellar/varial-sdk` 7.0.0 types also allow raw bytes from older extensions (its "V3" response), which the connector converts to base64.
Sources: https://docs.varialwallet.com/extension-varial-sdk/signing.md , `node_modules/@stellar/varial-sdk/src/signMessage.ts`

**StrKey.** A `G...` address is base32 of a version byte (`6 << 3`), the 32-byte Ed25519 public key and a little-endian CRC16-XModem checksum. The server decodes and checks it before verifying a signature. Checked in tests: the SEP-53 test address decodes and its signatures verify, a changed checksum character is rejected, and freshly generated keys encode and decode back.

## 12. Swap execution (2026-12-03)

**Horizon endpoints for swaps**, checked against `https://horizon.stellar.lobstr.co`:

- `GET /fee_stats` returns `last_ledger_base_fee` and `fee_charged` percentiles as strings of stroops. On the day of the check the base fee was 100 and the 70th percentile 3,484 stroops, with ledgers 75% full.
- `GET /paths/strict-send?source_asset_type=native&source_amount=100&destination_assets=USDC:GA5Z...` returned one record with `destination_amount` and an empty `path` for the direct book. Tidemind does not depend on it today; the testnet issue does.
- `GET /accounts/{id}` carries `sequence`, `subentry_count`, `num_sponsoring`, `num_sponsored` and per-balance `limit`, `buying_liabilities` and `selling_liabilities`, which the balance and trustline checks use.
- `POST /transactions` takes a form field `tx` with the envelope XDR; failures return result codes under `extras.result_codes`.
Source: https://developers.stellar.org/docs/data/apis/horizon/api-reference

**Path payments.** `pathPaymentStrictSend` takes `sendAsset`, `sendAmount`, `destination`, `destAsset`, `destMin` and up to 5 intermediate `path` assets; the network fails the operation (`op_under_dest_min`) rather than deliver less than `destMin`. Operations in one transaction succeed or fail together.
Source: `@stellar/stellar-base` 15.0.0 type definitions, https://developers.stellar.org/docs/learn/fundamentals/transactions/list-of-operations

**Wallet transaction signing.** `@stellar/varial-sdk` 7.0.0 exports `signTransaction(xdr, { networkPassphrase, address })`, returning `{ signedTxXdr, signerAddress, error? }`.
Source: `node_modules/@stellar/varial-sdk/src/signTransaction.ts`

**Soroban one operation per transaction.** A transaction with a Soroban host function holds only that operation, so splitting one swap across Soroban venues atomically needs a router contract that calls them all. That is why `swap-router` exists, and why multi-venue calls inside it are a contract issue rather than several operations.
Source: https://developers.stellar.org/docs/learn/fundamentals/contract-development/contract-interactions/stellar-transaction
