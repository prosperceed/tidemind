# Move focus to results after a route search

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `accessibility`, `complexity: trivial`, `good first issue`

## Context

After pressing Find routes, keyboard and screen reader users stay on the button and have to tab through the form to reach results.

## Acceptance criteria

- [ ] When a quote returns, focus moves to the Ranked routes heading
- [ ] When the quote fails, focus moves to the error message
- [ ] Focus does not move on later route selections

## Files or modules to touch

- `apps/web/features/routes/route-explorer.tsx`
- `apps/web/components/ui/panel.tsx`

## Test expectations

Component test with a mocked client asserting `document.activeElement` after success and after error.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
