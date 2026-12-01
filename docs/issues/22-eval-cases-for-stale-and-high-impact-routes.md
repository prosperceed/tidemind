# Eval cases for stale and high-impact routes

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `evals`, `complexity: trivial`, `good first issue`

## Context

The eval fixtures cover splits, thin pairs and multi-hop routes. They do not include a route whose best option carries a `stale-data` warning only, or an extreme price impact.

## Acceptance criteria

- [ ] Two new quote fixtures in `packages/ai/evals/fixtures/`, generated from the fixture router (document the request used in the PR)
- [ ] Both pass with the mock provider
- [ ] Add a check that `stale-data` routes mention staleness in risks

## Files or modules to touch

- `packages/ai/evals/fixtures/`
- `packages/ai/evals/checks.ts`

## Test expectations

`pnpm eval:ai` and `packages/ai/test/evals.test.ts` pass with the new cases.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
