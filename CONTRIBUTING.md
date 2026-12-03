# Contributing to Tidemind

Thanks for helping. This page tells you how to get set up, how work is assigned, and what a mergeable pull request looks like.

## Ground rules

- **Wait for assignment.** Comment on an issue to ask for it, then wait until a maintainer assigns you. One open issue per person at a time unless a maintainer says otherwise.
- **Our review promise.** Maintainers respond to every PR and issue comment within 48 hours, usually sooner. If you have heard nothing after 48 hours, ping the maintainer in the PR.
- **Keep scope tight.** A PR solves the issue it links and nothing else. Spot something unrelated? Open an issue.
- **Funds stay with the user.** The server never signs, never holds keys and never relays a transaction it did not prepare for the signed-in wallet. Swap and contract issues touch real funds: read [docs/swaps.md](docs/swaps.md), keep the minimum-received and deadline checks, and test on testnet. If a change looks like it needs more, stop and ask in the issue.
- **Be honest about data.** Mock data must be labelled as mock in the UI and docs. Never present fixtures as market data.
- **Submit work you understand and have tested.** Low-effort or untested generated code is closed without review.

## Setup

```bash
pnpm bootstrap
```

```bash
pnpm dev
```

Node 22.12+ and pnpm 12, plus the Freighter (now Varial) browser extension to sign in to the app locally; without `DATABASE_URL`, sign-ins live in memory. Tests need no wallet. Restart `pnpm dev` after editing `.env`. The default `.env` reads live mainnet data from a public Horizon; set `TIDEMIND_DATA_SOURCE=fixture` to work offline. Tests never touch the network: they replay recorded Horizon responses from `apps/web/test/fixtures/horizon`. See the README for optional Groq, Ollama, wallet and database setup.

## Branches and commits

- Branch from `main`: `feat/<short-name>`, `fix/<short-name>`, `docs/<short-name>`, `test/<short-name>`, `chore/<short-name>`.
- Conventional commits, short and specific: `feat(router): add comet weighted pool adapter`, `fix(web): keep stale data visible on refresh errors`, `test(ai): add eval case for stale routes`.
- No co-author or tool attribution trailers, no emoji.

## Pull requests

1. Link the issue in the description with `Closes #<number>`.
2. Fill in the PR template: what changed, why, how you tested, screenshots for UI changes.
3. Run `pnpm check` locally. CI runs the same lint, typecheck, tests with coverage and build.
4. Add tests with your change: unit tests for logic and schemas, component tests for UI, API tests for route handlers, eval cases for prompt changes.
5. Keep PRs under about 400 changed lines when you can. Split bigger work and say so in the issue.

### How a pull request gets merged

`main` is protected. Every change lands through a pull request, and a PR can merge only when all of these hold:

1. **CI is green**: both the `Lint, typecheck, test, build` and `Soroban contracts` jobs pass on the latest commit, and the branch is up to date with `main` (use **Update branch**).
2. **Copilot has reviewed it.** Copilot reviews every PR automatically, and again on each push, against the linked issue's acceptance criteria and the rules in `.github/copilot-instructions.md`. Address its comments or reply with why they do not apply.
3. **The maintainer approved it.** Approval comes from the code owner (`.github/CODEOWNERS`). New commits after an approval dismiss it, so the latest push must be the approved one.
4. **Every review thread is resolved.**

PRs are squash-merged, so the PR title becomes the commit message: write it as a conventional commit. The branch is deleted after merge. For a first-time or outside contributor, CI runs once a maintainer approves the workflow run.

A maintainer reviews within 48 hours. Expect concrete comments; we approve once they are resolved and CI is green.

## Code standards

- TypeScript strict, no `any`, no unchecked casts. Validate every boundary with Zod: env, API input and output, AI output, DB rows.
- Server components by default. Client components stay small and fetch only through `@tidemind/sdk` against `/api/*`. Never import fixtures into UI code.
- Feature folders (`apps/web/features/<feature>`) over layer dumping. Small files, clear names.
- Comments only where intent is not obvious. No commented-out code.
- Every user-visible string goes in `apps/web/locales/en.json`.
- Accessibility is a requirement: semantic HTML, labelled controls, visible focus, keyboard support.
- All model calls go through `packages/ai`. Never call a model from a client component, and never send wallet addresses or user identifiers to a provider.

## Where things live

| You want to | Look at |
| --- | --- |
| Add a live venue | `apps/web/server/data/live`, [docs/extending.md](docs/extending.md) |
| Change the API | `packages/schemas/src/endpoints.ts`, then the route handler, then [docs/api.md](docs/api.md) |
| Change a prompt | Add a new version file in `packages/ai/prompts`, run `pnpm eval:ai` |
| Add a screen state or component | `apps/web/components`, `apps/web/features` |
| Add a language | [docs/i18n.md](docs/i18n.md) |

## Drips Wave

Tidemind takes part in Drips Wave on Stellar. Issues carry a complexity of Trivial, Medium or High, set by the maintainers. Points are awarded only for merged work on issues you were assigned, and issues must be resolved before the Wave ends. Read the current rules at https://docs.drips.network/wave before you apply.

## Conduct and security

Follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md), never in a public issue.
