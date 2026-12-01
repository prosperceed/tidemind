# Tidemind

Tidemind is a liquidity engine for the Stellar network. It routes swaps across every venue, helps market makers quote thin pairs inside hard risk limits, and backtests strategies before any funds move. Language models explain results; deterministic code makes every decision.

> **Status: early.** The interface, API contract and AI layer are built. Market data is synthetic fixture data until the live adapters land (see the [roadmap](docs/roadmap.md)). Every screen labels mock data as mock data.

## The problem

Liquidity on Stellar is split across the Classic DEX orderbook (SDEX), Classic liquidity pools, and Soroban AMMs such as Soroswap, Aquarius, Phoenix and Comet. Classic path payments cross the SDEX and Classic pools, but cannot reach Soroban AMMs. Long-tail pairs, tokenized assets and local-currency pairs often have a few thousand dollars of depth and spreads above 100 bps, and market makers have little tooling to quote them safely.

## What Tidemind does

| Module | What it does | State |
| --- | --- | --- |
| Router | Best path and split for a swap across all venues, with fee, impact and minimum-received breakdowns | UI and API done, fixture-grade router |
| Quoting agent | Spreads and inventory for thin pairs, clamped by user-set risk limits | Simulation console done |
| Simulator | Backtests routes and strategies against a single-venue baseline | UI and API done, fixture replay |
| Insights | Liquidity gaps and anomalies from classical detectors, written up in plain language | Detectors done, template text |

The AI layer (`packages/ai`) explains why a route was chosen. It never signs, never moves funds and never changes risk limits. See [docs/ai.md](docs/ai.md).

## Run it in two minutes

You need Node 22.12+ (24 recommended) and pnpm 12. No API keys, database or wallet are required.

```bash
pnpm bootstrap
```

```bash
pnpm dev
```

Open http://localhost:3000. `pnpm bootstrap` installs dependencies and creates `.env` from `.env.example`; the defaults run everything offline on fixture data with the deterministic mock AI provider.

Optional extras:

- **Hosted AI:** set `GROQ_API_KEY` in `.env`. The model IDs in `.env.example` are suggestions; check Groq's model list. The Route Explorer switches to Groq automatically and falls back to the template if Groq is rate limited.
- **Local AI:** run [Ollama](https://ollama.com), then set `OLLAMA_BASE_URL` and the two `OLLAMA_MODEL_*` variables.
- **Wallet:** install the Freighter (now Varial) extension and click Connect wallet. The connection is read-only.
- **Database:** set `DATABASE_URL` to a Neon connection string, then run `pnpm db:migrate` and `pnpm db:seed`. The app does not read the database yet.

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
contracts           Soroban contracts in Rust: venue registry, risk guard
simulator           Ledger replay and backtests (Phase 5)
db                  Drizzle schema, SQL migrations, seed
docs                Architecture, research, roadmap, threat model, issue drafts
```

## Make your first contribution

1. Read [CONTRIBUTING.md](CONTRIBUTING.md). It covers branches, commits, PRs and the 48-hour review promise.
2. Pick an issue labelled `good first issue`. Drafts live in [docs/issues](docs/issues/README.md) until they are opened on GitHub.
3. Comment to be assigned, and wait for assignment before you start.
4. Run `pnpm check` before you open the PR, and link it with `Closes #<issue>`.

Good places to start: a new venue adapter ([docs/extending.md](docs/extending.md)), a new chart, a locale ([docs/i18n.md](docs/i18n.md)), or an eval case for the route explainer.

## Docs

- [Architecture](docs/architecture.md): how data flows, with a diagram
- [API](docs/api.md): endpoints, envelope and error codes
- [AI layer](docs/ai.md): providers, fallbacks, caching, evals and honesty rules
- [Extending](docs/extending.md): venue adapters, price sources, strategies, LLM providers
- [Database](docs/database.md): tables and migrations
- [Admin console](docs/admin.md): roles, tools and security model
- [Threat model](docs/threat-model.md)
- [Roadmap](docs/roadmap.md)
- [Research notes](docs/research.md): every external fact we rely on, with sources

## License

[Apache-2.0](LICENSE). Tidemind is research software and nothing in it is financial advice.
