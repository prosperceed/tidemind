# Route explainer prompt v2 with an eval comparison

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `prompts`, `complexity: medium`

## Context

Prompt changes should be measured, not eyeballed. There is one prompt version and no way to compare two.

## Acceptance criteria

- [ ] Add `prompts/route-explainer/v2.ts` that passes venue display names in the input
- [ ] Add `pnpm eval:ai --compare v1,v2` that runs both versions over all fixtures and prints pass counts side by side
- [ ] Switch the registry to v2 only if it passes at least as many checks with the mock and with Groq

## Files or modules to touch

- `packages/ai/prompts/route-explainer/v2.ts`
- `packages/ai/prompts/index.ts`
- `packages/ai/evals/run.ts`

## Test expectations

Unit test that the cache key differs between versions; evals pass for v2 with the mock provider.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
