# Stellar Wallets Kit connector (read-only)

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `wallet`, `complexity: medium`

## Context

Wallet connection uses Freighter (Varial) only. Stellar Wallets Kit supports xBull, Albedo, Lobstr, Hana, WalletConnect and hardware wallets (see `docs/research.md`). This issue is read-only: no signing.

## Acceptance criteria

- [ ] `WalletsKitConnector` implements `WalletConnector` (connect, disconnect, read address and network) using the kit's documented API
- [ ] Loaded with a dynamic import only when chosen, so it does not grow the main bundle
- [ ] Settings lets the user pick the connector
- [ ] No sign method is added anywhere

## Files or modules to touch

- `apps/web/lib/wallet/wallets-kit.ts`
- `apps/web/lib/wallet/store.ts`
- `apps/web/features/settings/settings-view.tsx`

## Test expectations

Unit tests with the kit module mocked: success, user rejection, invalid address. A test asserting `WalletConnector` has no signing method.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
