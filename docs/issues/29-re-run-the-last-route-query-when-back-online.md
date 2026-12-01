# Re-run the last route query when back online

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `ui states`, `complexity: medium`

## Context

If the connection drops during a route search the user sees an offline error and must click again once back online.

## Acceptance criteria

- [ ] When a quote fails with `NETWORK_ERROR`, the Route Explorer remembers the request
- [ ] When the browser comes back online, it re-runs it once and announces that it did
- [ ] Navigating away discards the pending retry

## Files or modules to touch

- `apps/web/features/routes/route-explorer.tsx`

## Test expectations

Component test simulating `offline` and `online` events with a mocked client.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
