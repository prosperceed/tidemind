# Show impact and fees on route cards on small screens

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `ui`, `complexity: trivial`, `good first issue`

## Context

On screens narrower than 640 px, route cards hide price impact and fees (`hidden sm:block`), which are the two numbers that matter most when comparing routes.

## Acceptance criteria

- [ ] Impact and fees are visible on every route card at 375 px width
- [ ] Layout stays readable without horizontal scrolling
- [ ] No change at desktop widths

## Files or modules to touch

- `apps/web/features/routes/route-list.tsx`

## Test expectations

Component test that impact and fee values render; a screenshot at 375 px in the PR.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
