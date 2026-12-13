# Database

Postgres on Neon, accessed through Drizzle ORM. The schema is in `db/src/schema.ts`; migrations are plain SQL committed in `db/migrations`. The app uses it today for wallet sign-in and the admin console; market data tables are wired in during Phase 2.

## Commands

```bash
pnpm db:migrate
```

Applies every pending migration to `DATABASE_URL`, in order. Safe to re-run.

```bash
pnpm db:seed
```

Upserts the fixture venues, assets and pools for testnet. Idempotent.

```bash
pnpm admin:create --email you@example.com --name "Your Name"
```

Creates an admin (owner by default; `--role operator` or `--role viewer` for others) and prints a one-time temporary password. See [admin.md](admin.md).

```bash
pnpm db:generate
```

Generates a new numbered migration from schema changes. Commit it with the schema change and add a matching rollback file.

The `db:*` scripts read `DATABASE_URL` from the repository-root `.env` (the one `pnpm bootstrap` creates). A value already exported in your shell or set in CI takes precedence over the file. Paste the Neon connection string as is; quotes are optional.

### Troubleshooting

- **`DATABASE_URL must be a Postgres connection string`**: the root `.env` has no `DATABASE_URL`, or it is empty. The error message prints the exact file path it looked at.
- **`fetch failed` or `ETIMEDOUT`**: the Neon driver talks to Neon over HTTPS. On networks without working IPv6, Node's default dual-stack connect gives each attempt only 250 ms, which a slow IPv4 link can miss. The db client raises that per-attempt timeout to 2 s, so this should no longer happen; if it does, check that `curl -4 https://<your-neon-host>/sql` reaches the host from the same machine.
- Errors print every nested cause, with the connection string redacted.

## Rollback

Every migration has a reverse script in `db/migrations/down/`. They are destructive and run by hand:

```bash
psql "$DATABASE_URL" -f db/migrations/down/0002_wallet_auth.down.sql
```

Roll back newest first: `0003_swap_preparations`, then `0002_wallet_auth`, then `0001_admin`, then `0000_initial`.

## Tables

| Table | Holds |
| --- | --- |
| `venues` | Venue metadata and adapter id |
| `assets` | Assets per network; issuer and contract id format-checked |
| `pools` | Pools per venue and pair, with on-chain id when real |
| `depth_snapshots` | Time series of pool state, depth, spread and TVL; feeds the simulator. Not written yet: live depth samples are kept in memory today, and persisting them is [issue #1](https://github.com/prosperceed/tidemind/issues/1) |
| `quote_snapshots` | Router results for audit and replay |
| `saved_routes` | User-saved route queries |
| `simulations`, `simulation_results` | Backtest and quoting runs |
| `alerts` | Detector findings with text provenance (model or template, provider, prompt version) |
| `agent_configs` | Quoting agent settings; a check constraint allows only `simulation` mode |
| `wallet_profiles` | One row per wallet and network that has signed in: public key (format-checked), first seen, last seen. No secrets anywhere |
| `wallet_challenges` | One-time sign-in messages: address, message, expiry, when used. Expired rows are pruned on each new challenge |
| `wallet_sessions` | Wallet sessions, stored as SHA-256 of the cookie token, with expiry and last use |
| `swap_preparations` | Hashes of unsigned swap transactions the server built, per wallet, until they expire or are submitted |
| `ai_cache` | Agent output cache with TTL |
| `ai_requests` | One row per agent call (route-explainer and insight-writer; provider calls and fallbacks, not cache hits): provider, model, latency, input hash. Never raw inputs |
| `admin_users` | Admin accounts: role, status, scrypt password hash, lockout state |
| `admin_sessions` | Admin sessions, stored as SHA-256 of the cookie token |
| `audit_log` | Append-only record of admin actions |
| `app_settings` | Runtime settings admins change without a deploy, such as the AI kill switch |
| `venue_overrides` | Admin overrides of a venue's status, with reason and author |

Never add a column for private keys, seeds, mnemonics or provider keys. `db/test/schema.test.ts` fails if one appears.
