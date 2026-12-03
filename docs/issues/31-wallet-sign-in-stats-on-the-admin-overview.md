# Wallet sign-in stats on the admin overview

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `admin`, `database`, `complexity: medium`

## Context

Wallet sign-ins are stored in `wallet_profiles` and `wallet_sessions` (see `docs/wallet-sign-in.md`), but the admin overview does not show them. Operators should see how many wallets use Tidemind without seeing who.

## Acceptance criteria

- [ ] The admin overview shows: distinct wallets signed in ever, wallets seen in the last 24 hours, and active sessions
- [ ] Counts only. No addresses appear anywhere in the admin console or the API response
- [ ] Works with the Postgres and memory wallet stores

## Files or modules to touch

- `packages/schemas/src/admin.ts` (`AdminOverviewSchema`)
- `apps/web/server/wallet/store.ts` and both store implementations
- `apps/web/server/admin/operations-service.ts`
- `apps/web/features/admin/overview-view.tsx`

## Test expectations

API test in `apps/web/test/api/admin.test.ts` that signs two wallets in and checks the counts, and that the response contains no `G...` address.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
