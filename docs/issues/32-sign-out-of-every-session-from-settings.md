# Sign out of every session from Settings

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `wallet`, `api`, `complexity: medium`

## Context

A wallet can be signed in on several browsers. Settings can only end the current session. A user who signed in on a shared computer should be able to end them all.

## Acceptance criteria

- [ ] `POST /api/auth/signout-all` ends every session of the signed-in wallet, on all networks, and clears the cookie
- [ ] Added to `endpoints.ts` as a wallet-only endpoint, same-origin only
- [ ] Settings shows a "Sign out everywhere" button with a confirmation dialog
- [ ] `docs/api.md` and `docs/wallet-sign-in.md` are updated

## Files or modules to touch

- `packages/schemas/src/endpoints.ts`, `packages/schemas/src/wallet-auth.ts`
- `apps/web/server/wallet/store.ts`, `memory-store.ts`, `postgres-store.ts`, `service.ts`
- `apps/web/app/api/auth/signout-all/route.ts`
- `apps/web/features/settings/settings-view.tsx`

## Test expectations

API test: sign in twice as the same wallet, sign out everywhere from one session, and both cookies get `401`. A second wallet's session is untouched.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: transaction signing, key handling or moving funds.
