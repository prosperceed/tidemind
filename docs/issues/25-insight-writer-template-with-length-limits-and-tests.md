# Insight writer template with length limits and tests

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `ai templates`, `complexity: trivial`, `good first issue`

## Context

The insight-writer agent (`packages/ai/src/agents/insight-writer.ts`) now writes the most severe insights and falls back to template text produced by `describe()` in `apps/web/server/data/services/insights.ts`. The template should live next to the agent in `packages/ai`, like the route explainer's, and have its own tests.

## Acceptance criteria

- [ ] Move the template into `packages/ai/src/agents/insight-writer-template.ts` with an input schema of detector findings
- [ ] Titles stay under 140 characters and bodies under 600, matching `InsightSchema`
- [ ] The insights service calls the template; responses are unchanged
- [ ] The insight-writer eval check "template also passes" keeps passing

## Files or modules to touch

- `packages/ai/src/agents/insight-writer-template.ts`
- `apps/web/server/data/services/insights.ts`

## Test expectations

Unit tests for each finding kind and for very long venue lists staying within limits.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
