# Show cache age on cached explanations

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `ui states`, `complexity: trivial`, `good first issue`

## Context

Cached explanations show a Cached badge but not how old they are.

## Acceptance criteria

- [ ] Store the original generation time with the cache entry and return it in provenance
- [ ] The Cached badge reads "Cached, 4m old"
- [ ] Schema and docs updated

## Files or modules to touch

- `packages/schemas/src/ai.ts`
- `packages/ai/src/agents/route-explainer.ts`
- `apps/web/components/ai/explanation-panel.tsx`

## Test expectations

Agent test that a cache hit returns the first generation time; component test for the badge text.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
