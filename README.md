# Tidemind

Tidemind is a liquidity engine for the Stellar network. It routes swaps across every venue, helps market makers quote thin pairs inside hard risk limits, and backtests strategies before any funds move. Language models explain results; deterministic code makes every decision.

> **Status: early, partly live.** On mainnet, the SDEX orderbook and Classic liquidity pools are read live from Horizon for nine real pairs, with real prices, depth, spreads and 24-hour volume. Two AI agents work on that data: one explains routes, one writes up liquidity gaps. Soroban AMMs (Soroswap, Aquarius, Phoenix, Comet) are not live yet; their adapters are open contributor issues. Testnet has no real markets, so it serves labelled fixture data. Every screen says which kind of data it shows. See the [roadmap](docs/roadmap.md).

## The problem

Liquidity on Stellar is split across the Classic DEX orderbook (SDEX), Classic liquidity pools, and Soroban AMMs such as Soroswap, Aquarius, Phoenix and Comet. Classic path payments cross the SDEX and Classic pools, but cannot reach Soroban AMMs. Long-tail pairs, tokenized assets and local-currency pairs often have a few thousand dollars of depth and spreads above 100 bps, and market makers have little tooling to quote them safely.

## What Tidemind does

| Module | What it does | State |
| --- | --- | --- |
| Market data | Live depth, spreads, prices and 24h volume for 9 mainnet pairs, from Horizon | **Live** for SDEX and Classic pools; Soroban AMMs open for contributors |
| Router | Best path and split for a swap across venues, with fee, impact and minimum-received breakdowns | Routes over live SDEX and Classic pool data; the optimizer is still a simple one (Phase 3) |
| Swaps | Execute a quoted route from the Route Explorer: review, sign in your wallet, done | **Works** for SDEX and Classic pool routes on mainnet, off by default. Soroban routes go through the `swap-router` contract, whose adapters are open for contributors. See [docs/swaps.md](docs/swaps.md) |
| Insights | Liquidity gaps and anomalies from classical detectors, written up by the insight-writer agent | **Live** detectors on real data; AI text with template fallback |
| Quoting agent | Spreads and inventory for thin pairs, clamped by user-set risk limits | Simulation console on live prices. The `risk-guard` Soroban contract can check quotes on-chain; wiring the console to it is Phase 5 |
| Simulator | Backtests routes and strategies against a single-venue baseline | Current live pools replayed along a synthetic depth path; ledger replay is Phase 5 |
| Wallet sign-in | The app opens only for a signed-in Stellar wallet: it signs one plain-text message (SEP-53), never a transaction | Done; sessions stored in Postgres, or in memory during development |
| Admin console | Pause venues, pause AI, manage admins, audit log | Done, needs a database |

Two AI agents run on this data, through `packages/ai`: **route-explainer** says why a route won, and **insight-writer** turns detector findings into short alerts. Both are schema-validated, cached, rate limited and fall back to deterministic templates. They never sign, never move funds and never change risk limits. See [docs/ai.md](docs/ai.md).

## Run it in two minutes

You need Node 22.12+ (24 recommended), pnpm 12, and the Freighter (now Varial) browser extension to sign in to the app. No API keys or database are required.

```bash
pnpm bootstrap
```

```bash
pnpm dev
```

Open http://localhost:3000 and click **Sign in with wallet** on any app screen. `pnpm bootstrap` installs dependencies and creates `.env` from `.env.example`. The defaults read live mainnet data from a public Horizon (no key needed) and use the deterministic mock AI provider. To work fully offline, set `TIDEMIND_DATA_SOURCE=fixture`.

Optional extras:

- **Hosted AI:** set `GROQ_API_KEY` in `.env`. The model IDs in `.env.example` are suggestions; check Groq's model list. The Route Explorer switches to Groq automatically and falls back to the template if Groq is rate limited.
- **Local AI:** run [Ollama](https://ollama.com), then set `OLLAMA_BASE_URL` and the two `OLLAMA_MODEL_*` variables.
- **Database:** set `DATABASE_URL` to a Neon connection string, then run `pnpm db:migrate`. Wallet sign-ins and the admin console then live in Postgres; without it, development keeps sign-ins in memory. `pnpm db:seed` loads the fixture catalog.

- **Swaps:** set `SWAPS_ENABLED=true` to let signed-in wallets execute SDEX and Classic pool routes on mainnet with real funds. An optional fee (`SWAP_FEE_BPS`, at most 50 bps, paid to `SWAP_FEE_TREASURY`) is shown before every signature. Read [docs/swaps.md](docs/swaps.md) first.

Sign-in asks the wallet to sign one message that names this site and a one-time code. It is not a transaction and cannot move funds. Tidemind stores your public key and sign-in times, never a secret key. Settings shows your real balances, read in the browser straight from Horizon. See [docs/wallet-sign-in.md](docs/wallet-sign-in.md).

After editing `.env`, restart `pnpm dev`. `apps/web/.env` is a link to the root `.env`, and Next's file watcher does not see changes made through the link.

## Checks

```bash
pnpm check
```

That runs lint, typecheck, all tests and a production build, the same as CI. Individual steps: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage`, `pnpm build`, `pnpm eval:ai`.

## Repository layout

```
apps/web            Next.js 16 app: screens, API route handlers, fixture adapters
packages/schemas    Zod schemas for every API request and response (the contract)
packages/sdk        Typed API client used by the frontend
packages/ai         LLM providers, provider chain, agents, versioned prompts, evals
packages/fixtures   Synthetic venues, assets and pools, labelled as fixtures
packages/engine     Routing and pricing core (Phase 3)
contracts           Soroban contracts in Rust: venue registry, risk guard, swap router
simulator           Ledger replay and backtests (Phase 5)
db                  Drizzle schema, SQL migrations, seed
docs                Architecture, research, roadmap, threat model, swaps, sign-in
```

## Make your first contribution

1. Read [CONTRIBUTING.md](CONTRIBUTING.md). It covers branches, commits, PRs and the 48-hour review promise.
2. Pick an [open issue](https://github.com/prosperceed/tidemind/issues). Each has a complexity label; start with one labelled [`good first issue`](https://github.com/prosperceed/tidemind/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
3. Comment to be assigned, and wait for assignment before you start.
4. Run `pnpm check` before you open the PR, and link it with `Closes #<issue>`.

Good places to start: a live Soroban AMM adapter for Aquarius, Soroswap, Phoenix or Comet ([docs/extending.md](docs/extending.md)), persisting depth history to Postgres, a new chart, a locale ([docs/i18n.md](docs/i18n.md)), or an eval case for one of the agents.

## Docs

- [Architecture](docs/architecture.md): how data flows, with a diagram
- [API](docs/api.md): endpoints, envelope and error codes
- [AI layer](docs/ai.md): providers, fallbacks, caching, evals and honesty rules
- [Extending](docs/extending.md): venue adapters, price sources, strategies, LLM providers
- [Database](docs/database.md): tables and migrations
- [Deploying](docs/deploy.md): Vercel settings and the env needed for live data and swaps
- [Admin console](docs/admin.md): roles, tools and security model
- [Threat model](docs/threat-model.md)
- [Roadmap](docs/roadmap.md)
- [Research notes](docs/research.md): every external fact we rely on, with sources

## License

[Apache-2.0](LICENSE). Tidemind is research software and nothing in it is financial advice.
