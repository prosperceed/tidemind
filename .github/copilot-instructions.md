# Review instructions for Tidemind

Tidemind is an open-source liquidity engine for Stellar: a Next.js 16 app with a typed API (`apps/web`), shared Zod schemas (`packages/schemas`), an AI layer (`packages/ai`), a Drizzle database (`db`) and Soroban contracts in Rust (`contracts`). Read `CONTRIBUTING.md` and `docs/architecture.md` for the conventions.

When reviewing a pull request, check these first and say clearly which ones fail.

## Is the task valid and complete?

1. The description links exactly one issue with `Closes #N`. If it does not, say so.
2. Read that issue. Go through its **Acceptance criteria** one by one and state for each whether the diff meets it, misses it or only partly meets it.
3. Check the issue's **Test expectations**: the tests it asks for exist and test the behavior, not just that code runs.
4. Flag changes outside the issue's scope (files or features the issue did not ask for).
5. Flag work that looks unfinished: TODOs, placeholder values, commented-out code, mocked data shown as real.

## Rules that must hold

- Funds and keys: the server never signs, never stores a secret key and never relays a transaction it did not prepare for the signed-in wallet. Swaps keep a minimum received (`destMin` or `min_out`) and a deadline. Fees stay capped at 50 bps.
- Data honesty: fixture data is labelled as mock in the API (`meta.source`) and the UI. Nothing invents market data, endpoints, contract addresses or model IDs; new external facts are cited in `docs/research.md`.
- Contracts: admin actions require auth, user actions require the user's auth, math is checked (no unchecked overflow), and every new path has a unit test including failure cases.
- API: every request and response is validated with the schemas in `packages/schemas`; new endpoints are added to `endpoints.ts` and stay wallet-only unless there is a reason to make them public.
- AI: model calls go through `packages/ai`; prompts carry only public market data, never wallet addresses or user identifiers; model output is schema-validated with a template fallback; prompt changes add a new prompt version and eval cases.
- Strict TypeScript: no `any`, no unchecked casts. Every user-visible string is in `apps/web/locales/en.json`. Controls are labelled and keyboard reachable.
- Docs: behavior changes update the matching file in `docs/`.
- Commits and text: conventional commit messages, no emoji, no tool attribution or co-author trailers.

## How to write the review

Start with a one-line verdict: **Ready for maintainer review**, **Needs changes** or **Does not match the issue**. Then the acceptance criteria checklist, then concrete problems with file and line, most serious first. Skip style nits that lint already enforces.
