# Swaps

A signed-in user can execute a quoted route from the Route Explorer. Tidemind never holds funds or keys: the server builds an unsigned transaction, the user's wallet shows it and signs it, and the server relays exactly that transaction to Stellar.

What works today, and what is left for contributors ([open swap issues](https://github.com/prosperceed/tidemind/issues?q=is%3Aissue+is%3Aopen+label%3Aswaps)):

| Route type | Status |
| --- | --- |
| SDEX and Classic pools, single path or split | **Works** on mainnet, as Classic path payments |
| Soroban AMMs (Soroswap, Aquarius, Phoenix, Comet) | Refused with a clear message. The `swap-router` contract is ready; venue adapters and app wiring are open issues |
| Testnet | Not executable: testnet serves fixture data. A testnet flow is an open issue |
| Exact output (strict receive) | Open issue |

## Turning it on

Off by default. In `.env`:

```bash
SWAPS_ENABLED=true
SWAP_FEE_BPS=10
SWAP_FEE_TREASURY=G...
```

`SWAPS_ENABLED=true` needs `TIDEMIND_DATA_SOURCE=live`. `SWAP_FEE_BPS` is 0 to 50 (0 to 0.5%); above 0 it needs `SWAP_FEE_TREASURY`. If those do not fit, swaps stay off (the review panel says so and the server log names the setting); sign-in and market data keep working. Restart `pnpm dev` after editing `.env`. In production, swaps also need `DATABASE_URL` with migrations applied (`pnpm db:migrate`): sign-in and prepared swaps live there.

## Flow

```mermaid
sequenceDiagram
  participant U as User
  participant B as Browser
  participant W as Wallet
  participant A as Tidemind API
  participant H as Horizon

  U->>B: Review swap on a quoted route
  B->>A: POST /api/swaps/prepare { quote, routeId }
  A->>A: quote again, find the same route
  A->>H: account, fee stats (and the treasury's trustlines)
  A->>A: checks, build unsigned transaction, remember its hash
  A-->>B: numbers, checks, unsigned XDR
  U->>B: Sign and swap
  B->>W: signTransaction(xdr)
  W-->>U: shows the transaction
  U->>W: approve
  W-->>B: signed XDR
  B->>A: POST /api/swaps/submit { preparationId, signedXdr }
  A->>A: same hash, same source, valid signature, not used before
  A->>H: POST /transactions
  H-->>A: hash, ledger (or result codes)
  A-->>B: result
```

## The transaction

One Stellar transaction, from the user's account:

- One `pathPaymentStrictSend` per route leg, paying the user's own account. Each has `destMin`: the leg's expected output less the slippage tolerance. Split routes are two operations in the same transaction, so they execute together or not at all.
- When a fee applies, one `payment` of the fee to `SWAP_FEE_TREASURY`, in the input asset.
- Time bounds that end at the deadline (120 seconds by default, 30 to 600 allowed).
- Memo `tidemind swap`.
- Network fee per operation: Horizon's recent 70th percentile, between 100 and 100,000 stroops.

Expected output per leg is the fresh quote's output scaled down to the leg's share of the input after the fee. Price impact grows with size, so scaling down is conservative.

## Checks before signing

The review dialog lists every check. Any failure blocks signing.

| Check | Fails when |
| --- | --- |
| venues | A hop uses a venue that is not SDEX or a Classic pool |
| route | A leg would send or receive nothing |
| account | The account does not exist on mainnet |
| balance | Spendable input (balance less selling liabilities, and for XLM less the account's reserve) is below the amount plus the network fee; or not enough XLM for the network fee |
| trustline | No trustline for the output asset, or not enough room under its limit |
| warnings | (warn only) The route has high price impact, thin pools or stale data |

Classic transactions cannot be simulated the way Soroban transactions can; these checks cover the same failures, and `destMin` covers price movement between review and execution.

## The fee

- Taken in the input asset, rounded down, from the amount the user entered. The rest is swapped.
- Shown in the review before signing, with the rate and the amount.
- Waived, and shown as waived, when the treasury account cannot hold the input asset (no trustline or no account), when the amount is too small to carry a fee, or when the user is the treasury. The swap never fails because of the fee.
- The cap of 50 bps is enforced in the env schema, the API schema and the contract.

**Treasury advice.** Use a dedicated account, ideally multisig, never an everyday wallet. Add trustlines for the assets you want to collect fees in; without one, that asset's fees are waived.

## Server rules

- The server never signs and never sees a secret key.
- The source account is the signed-in wallet from the session, never a value from the request.
- Submit relays only a transaction this server prepared for this wallet, with an unchanged hash, a valid signature from the wallet, before it expires, and only once. Prepared hashes live in the `swap_preparations` table when `DATABASE_URL` is set, so prepare and submit can land on different server instances (as on Vercel). Without a database, local development keeps them in memory.
- Prepare and submit are same-origin only and rate limited to 20 per minute per client.
- Network failures come back as plain messages (`op_under_dest_min` becomes "The price moved past your slippage limit, so nothing was swapped") under the error code `TRANSACTION_FAILED`.

## The swap-router contract

`contracts/crates/swap-router` is the on-chain path for Soroban venues, built and tested but not yet called by the app.

- `swap(user, venue, token_in, token_out, amount_in, min_out, deadline)`: signed by the user. Takes `fee_bps` of the input (rounded down) into the router, sends the rest to the venue's adapter, then measures what reached the user and fails the whole call below `min_out`. A dishonest adapter cannot short the user.
- Fees accrue in the router itself. A contract address needs no trustline, so every token's fee can be collected; the admin withdraws with `withdraw_fees(token, to, amount)`.
- `MAX_FEE_BPS = 50` is a constant in code. `set_fee_bps` above it fails, and so does the constructor.
- Only admin-approved adapters (`set_adapter(venue, address)`) are callable. `set_paused(true)` stops every swap.
- Two-step admin handover, as in the venue registry.

See [contracts/README.md](../contracts/README.md) for build and deploy commands.

## Before real money at scale

- Have the contract reviewed or audited before a mainnet deployment.
- Taking fees on swaps can carry licensing, compliance or tax duties depending on where you and your users are. Get professional advice before charging a fee in production.
- Publish the fee rate wherever users find the app; the review dialog always shows it.
