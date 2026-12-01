# Insight writer template with length limits and tests

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `ai templates`, `complexity: trivial`, `good first issue`

## Context

Insight text is produced by `describe()` in `server/data/services/insights.ts`. Before the insight-writer agent lands, the template should live where its fallback will live and be tested.

## Acceptance criteria

- [ ] Move the template into `packages/ai/src/agents/insight-writer-template.ts` with an input schema of detector findings
- [ ] Titles stay under 140 characters and bodies under 600, matching `InsightSchema`
- [ ] The insights service calls the template; responses are unchanged

## Files or modules to touch

- `packages/ai/src/agents/insight-writer-template.ts`
- `apps/web/server/data/services/insights.ts`

## Test expectations

Unit tests for each finding kind and for very long venue lists staying within limits.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
