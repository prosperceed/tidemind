# Threat model

What could go wrong, what we do about it today, and what is still open. Scope is the current code: web app, API, AI layer, database schema and the contracts as they land.

## Assets worth protecting

- User funds and keys (Tidemind holds neither, and that is deliberate; swaps are signed in the user's wallet)
- Swap fees collected by the deployer
- Provider API keys (`GROQ_API_KEY`, future data provider keys)
- Integrity of quotes and explanations users rely on
- The free-tier budget of hosted model providers
- Privacy of which wallets use Tidemind

## Threats and mitigations

| Threat | Mitigation today | Open |
| --- | --- | --- |
| Provider key leaks to the browser or logs | Keys read only in server env through Zod; only route handlers import `packages/ai`; errors are logged without request bodies; `.env*` is gitignored except `.env.example` with empty values | Secret scanning in CI |
| Wallet address sent to a model provider | Prompts are built from an explicit allow-list of public market fields; the signed-in address never enters agent input | Add a test that fails if any prompt contains a `G...` or `C...` id (evals check outputs today) |
| Prompt injection through market data (for example a malicious asset name) | Route data is wrapped in delimiters and the system prompt says to treat it as data; output is schema-validated and closed (`strictObject`), so a model cannot add fields such as an action | Asset names from live sources should be length-limited and stripped of control text before prompting |
| Model output drives an action | Agents only return text or proposals. No code path turns model output into a transaction, an order or a limit change | Phase 5 quote-advisor must keep proposals inside limits enforced in code |
| Misleading data shown as real | Every response carries `meta.source`; the UI shows a Mock data badge for fixtures; insights label template text | |
| Abuse of AI routes drains the provider budget | Per-client token bucket on `/api/ai/*`, caching by input and prompt version, fallback to templates on 429 | Shared rate limit store for multi-instance deploys (in-memory today) |
| Malformed or hostile API input | Every query and body is Zod-validated; amounts are bounded decimal strings; router path search is capped | Request body size limit at the edge |
| Stale or manipulated venue prices produce bad routes | Stale-data and thin-pool warnings on routes; venue-divergence detector flags outliers; book mids wider than 200 bps are not trusted for pricing | Cross-checking live venues against an independent price source |
| Third-party Horizon returns wrong data or goes down | Provider is configurable; every response is schema-validated; cached values are served for at most 15 minutes and flagged stale, marking the venue degraded; with no data at all the API says `UPSTREAM_UNAVAILABLE` instead of showing an empty market | Querying two providers and comparing |
| Public Horizon rate limits Tidemind | Per-endpoint caching (20 s to 5 min) with in-flight deduplication; one warm-up load at startup; a descriptive User-Agent | A shared cache across instances |
| Wallet address leaks through the balances feature | Balances are fetched in the browser directly from the network's Horizon; the Tidemind API never fetches or logs balances | |
| Who uses Tidemind becomes linkable | Sign-in stores the public key with sign-in times, because the user asked for persistent sign-in. Nothing else about the wallet is stored, and addresses are never sent to a model provider | Retention policy for idle `wallet_profiles` |
| Forged wallet sign-in | The server verifies an Ed25519 signature over the SEP-53 hash of a message it issued, with the public key decoded from the checksummed `G...` address; tested against the SEP's published vectors | |
| Replayed or relayed sign-in signature | Each challenge works once, expires after 5 minutes and is bound to one address; the message names the requesting host, so a signature collected by another site names that site | Reject challenges whose host does not match the configured public URL |
| Sign-in signature reused as a transaction signature | SEP-53 prefixes the hash with "Stellar Signed Message:", so it can never match a transaction hash | |
| User signs a swap that is worse than shown | The server quotes again before building; every path payment carries `destMin` from that quote less the user's slippage; time bounds end at the deadline; the wallet shows the same transaction the dialog describes | Show the wallet's own decoded summary next to Tidemind's |
| Submit endpoint used to relay arbitrary transactions | Submit accepts only a transaction this server prepared for the signed-in wallet: same hash, same source, a valid signature from that wallet, unexpired, once; preparations are stored in Postgres and removed atomically on submit | |
| Server signs or holds keys | No code path signs on the server; `@stellar/stellar-base` is used only to build and parse envelopes | |
| Fee set abusively high | 50 bps cap in the env schema, the API schema and the `swap-router` contract constant; the fee is shown before signing | Admin-controlled fee with audit trail (open issue) |
| Fees stuck in an asset the treasury cannot hold | Classic swaps waive the fee when the treasury lacks a trustline; the router keeps fees in its own contract balance, which needs no trustline | |
| Malicious or buggy venue adapter in the router | Only admin-approved adapters; the router measures what reached the user and reverts below `min_out` | External review before mainnet deployment |
| Phishing through a lookalike wallet prompt | Connect and message signing go through the official Freighter (Varial) SDK; the message says in plain words that it is not a transaction | |
| Session theft | Wallet session tokens are 256-bit, `HttpOnly`, `SameSite=Strict`, stored hashed, 7 days absolute and 24 hours idle; sign-in endpoints check `Origin` and are rate limited | Sign out everywhere |
| Multi-signer accounts | Sign-in proves control of the account's master key, not of the account under its thresholds (a limitation SEP-53 notes) | Acceptable while sign-in only gates read access |
| Database stores something sensitive | Schema has no secret columns; `wallet_profiles` only accepts `G...` keys; a test fails on secret-like columns | Row-level access rules once user data exists |
| Admin account takeover | scrypt hashes, 12-character minimum, per-client sign-in throttle, 15-minute lockout after 5 failures, identical responses for unknown emails, session tokens stored hashed, 12 h absolute and 2 h idle expiry | Multi-factor authentication |
| Cross-site requests against the admin API | `SameSite=Strict` session cookie plus an explicit `Origin` check on every admin write | |
| Rogue or careless admin | Role levels, no self-promotion or self-disable, last-owner protection, append-only audit log of every change | Two-person approval for taking venues offline |
| Contract bugs (Phase 4) | Contracts start without custody of funds; admin and owner actions require auth; unit tests cover auth failures | External review before mainnet deployment |

## Non-goals for now

Tidemind does not custody funds, sign on behalf of users or run market-making on mainnet. It submits only swaps the user signed in their own wallet. Anything beyond that needs its own threat review and maintainer sign-off.
