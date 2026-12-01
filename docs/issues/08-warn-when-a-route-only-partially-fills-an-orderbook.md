# Warn when a route only partially fills an orderbook

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `router`, `complexity: medium`

## Context

`orderbookOut` stops when the book runs out, so a very large order through the SDEX returns less than it should without saying why. The route only shows a large price impact.

## Acceptance criteria

- [ ] Add a `partial-fill` value to `RouteWarningSchema`
- [ ] The fixture router marks any route where an orderbook hop could not fill its input
- [ ] Route cards and the explanation template describe the warning
- [ ] Locale strings added

## Files or modules to touch

- `packages/schemas/src/routes.ts`
- `apps/web/server/data/router/fixture-router.ts`
- `packages/ai/src/agents/route-explainer-template.ts`
- `apps/web/locales/en.json`

## Test expectations

Router unit test with an order larger than the fixture SDEX book; API test asserting the warning; eval fixture regenerated if affected.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
