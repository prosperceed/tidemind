# Wallet sign-in

Every app screen (dashboard, routes, venues, simulator, quoting, insights, settings) and every data endpoint behind them needs a signed-in Stellar wallet. The landing page, `/api/health`, `/api/network` and the sign-in endpoints stay public. The admin console has its own sign-in (see [admin.md](admin.md)).

Sign-in proves that the visitor controls a Stellar account by signing one plain-text message. Signing in never touches a transaction: the wallet signs a SEP-53 message, which by design cannot be used as a transaction signature. Swaps are a separate, explicit step (see [swaps.md](swaps.md)).

## Flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Wallet (Freighter / Varial)
  participant A as Tidemind API
  participant D as Database

  B->>W: requestAccess()
  W-->>B: public key G...
  B->>A: POST /api/auth/wallet/challenge { address, network }
  A->>D: store challenge (message, expires in 5 min)
  A-->>B: { challengeId, message }
  B->>W: signMessage(message, { address })
  W-->>B: base64 Ed25519 signature (SEP-53)
  B->>A: POST /api/auth/wallet/verify { challengeId, address, signature }
  A->>D: consume challenge (once), verify signature
  A->>D: upsert wallet_profiles, insert wallet_sessions (token hash)
  A-->>B: session + Set-Cookie tm_wallet_session (HttpOnly)
```

1. The browser connects to the wallet through `@stellar/varial-sdk` and reads the public key.
2. The server creates a one-time challenge. The message names the site's host, the address, the network, a random 128-bit nonce and its issue and expiry times, and says in plain words that it is not a transaction.
3. The wallet shows the message and signs it. Per [SEP-53](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md), it signs `SHA-256("Stellar Signed Message:\n" + message)` with Ed25519 and returns the signature in base64.
4. The server consumes the challenge (a challenge works once, even when the signature fails), checks that the address matches the one it was issued to, decodes the public key from the `G...` address (with its checksum) and verifies the signature with `node:crypto`.
5. On success the server records the wallet in `wallet_profiles`, creates a session and sets the `tm_wallet_session` cookie.

## Sessions

- A 256-bit random token in an `HttpOnly`, `SameSite=Strict` cookie, `Secure` in production. The database stores only its SHA-256.
- Sessions last 7 days, and end after 24 hours without use.
- `POST /api/auth/signout` deletes the session and clears the cookie.
- When any data call returns `UNAUTHORIZED`, the app shows the sign-in screen again.

## Storage

| Setting | Where sessions live |
| --- | --- |
| `DATABASE_URL` set | Postgres: `wallet_challenges`, `wallet_profiles`, `wallet_sessions` (run `pnpm db:migrate`) |
| No database, development | In memory, lost on restart |
| No database, production | Nowhere: sign-in answers `NOT_CONFIGURED` |

What is stored: the public key, the network chosen at sign-in, sign-in and last-seen times, and session token hashes. Never a secret key, and never anything a wallet could use to sign on the user's behalf.

## Access rule in code

`endpointAccess(name)` in `packages/schemas/src/endpoints.ts` decides who may call each endpoint: `public`, `admin` or `wallet`. Endpoints are wallet-only unless listed as public, so a new endpoint is protected by default. `defineHandler` enforces it before validating input. The client-side gate (`components/wallet/wallet-gate.tsx`) only decides what to show; the server is the boundary.

## Local development

Install the Freighter (now Varial) browser extension, then open any app screen and click **Sign in with wallet**. Without `DATABASE_URL`, sessions live in memory and end when `pnpm dev` restarts. Tests never need a wallet: `apps/web/test/helpers.ts` signs every test request in, and `apps/web/test/wallet-helpers.ts` makes throwaway Ed25519 keys that sign like a wallet.

## Code

| File | Does |
| --- | --- |
| `apps/web/server/wallet/sep53.ts` | SEP-53 hash and signature check, tested against the SEP's published vectors |
| `apps/web/server/wallet/strkey.ts` | Decodes `G...` addresses to the raw public key, with version and CRC16 checks |
| `apps/web/server/wallet/service.ts` | Challenge, verify, current session, sign out |
| `apps/web/server/wallet/session.ts` | Cookie, expiry and `requireWallet` |
| `apps/web/server/wallet/postgres-store.ts`, `memory-store.ts` | Storage |
| `apps/web/lib/wallet/store.ts` | Client sign-in state and the sign-in sequence |
| `apps/web/lib/wallet/varial.ts` | Wallet connector: `connect`, `signMessage` (sign-in), `signTransaction` (swaps the user reviewed), `disconnect` |
