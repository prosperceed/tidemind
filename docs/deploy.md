# Deploying

Tidemind runs on any Node host. These notes cover Vercel, where the public demo runs.

## Project settings

- Root directory: `apps/web`. Vercel installs the whole pnpm workspace; `next.config.ts` traces files from the monorepo root so the shared packages land in the server bundle.
- Build command and output: the defaults (`next build`).

## Environment variables

Set these for the Production environment, then redeploy: Vercel reads env values at build and start, so a change needs a new deployment.

| Variable | Value | Needed for |
| --- | --- | --- |
| `TIDEMIND_DATA_SOURCE` | `live` | Live mainnet data. Without it the app serves labelled fixture data |
| `STELLAR_MAINNET_HORIZON_URL` | A mainnet Horizon, for example `https://horizon.stellar.lobstr.co` | Live data and swaps |
| `DATABASE_URL` | Neon connection string | Wallet sign-in and swaps. Without it production answers `NOT_CONFIGURED` |
| `SWAPS_ENABLED` | `true` | Executing swaps |
| `SWAP_FEE_BPS`, `SWAP_FEE_TREASURY` | `0` to `50`, and a `G...` account | An optional swap fee. Above 0 needs the treasury |
| `GROQ_API_KEY`, `GROQ_MODEL_FAST`, `GROQ_MODEL_REASONING` | Key and model IDs | Model-written explanations. Leave `GROQ_BASE_URL` empty for the default API |
| `ADMIN_STORE` | `postgres` (or unset with `DATABASE_URL`) | The admin console. `memory` is refused in production |

Run `pnpm db:migrate` against the production database after pulling new migrations.

## Checking a deployment

`GET /api/health` is public. It returns `dataSource: "live"` when live data is on. If a setting is invalid, every API route answers `503 NOT_CONFIGURED` with a message that names the settings to fix (never their values), and the function log has the full reason. Swap settings are the exception: if they do not fit (for example `SWAPS_ENABLED=true` without live data), only swaps turn off, and the log says why.

```bash
curl -s https://<your-deployment>/api/health
```
