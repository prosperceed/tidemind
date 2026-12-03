# Stellar Wallets Kit connector for sign-in

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `wallet`, `complexity: medium`

## Context

Wallet sign-in uses Freighter (Varial) only. Stellar Wallets Kit supports xBull, Albedo, Lobstr, Hana, WalletConnect and hardware wallets (see `docs/research.md`). Sign-in needs a connector that reads the address and signs one plain-text SEP-53 message (see `docs/wallet-sign-in.md`). Nothing else may be signed.

## Acceptance criteria

- [ ] `WalletsKitConnector` implements `WalletConnector` (connect, signMessage, disconnect) using the kit's documented API, and the PR links the docs that show its message signing follows SEP-53. Wallets that cannot sign SEP-53 messages are not offered
- [ ] Loaded with a dynamic import only when chosen, so it does not grow the main bundle
- [ ] The sign-in screen lets the user pick the wallet
- [ ] No method that signs a transaction or an auth entry is added anywhere

## Files or modules to touch

- `apps/web/lib/wallet/wallets-kit.ts`
- `apps/web/lib/wallet/store.ts`
- `apps/web/components/wallet/wallet-gate.tsx`

## Test expectations

Unit tests with the kit module mocked: success, user rejection, wrong signer, invalid address. An API test that a signature produced the way the kit documents verifies on the server.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: transaction signing, key handling or moving funds.
