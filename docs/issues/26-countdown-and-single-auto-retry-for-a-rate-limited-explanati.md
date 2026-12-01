# Countdown and single auto-retry for a rate-limited explanation

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `ui states`, `complexity: medium`

## Context

When `/api/ai/explain-route` returns 429, the panel shows the retry-after seconds as static text.

## Acceptance criteria

- [ ] The error state counts down the remaining seconds
- [ ] When it reaches zero, the panel retries once automatically, then waits for the user
- [ ] The countdown is announced politely, not every second

## Files or modules to touch

- `apps/web/components/ai/explanation-panel.tsx`
- `apps/web/features/routes/route-explorer.tsx`

## Test expectations

Component test with fake timers: countdown updates, one automatic retry, no second automatic retry.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
