# Sequence diagram for the explain-route flow

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `docs`, `complexity: trivial`, `good first issue`

## Context

`docs/ai.md` describes the route explainer flow in a numbered list. A diagram makes cache hits, retries and fallbacks easier to follow.

## Acceptance criteria

- [ ] A Mermaid sequence diagram in `docs/ai.md` covering: browser, API route, rate limiter, cache, provider chain, template fallback
- [ ] Shows the invalid-output retry and the rate-limited fallback paths
- [ ] Renders on GitHub

## Files or modules to touch

- `docs/ai.md`

## Test expectations

None beyond checking the diagram renders in the GitHub preview.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
