# Tidemind Soroban contracts

Rust contracts for the Stellar network, built on `soroban-sdk` 30. `venue-registry` and `risk-guard` hold no funds and call no other contracts. `swap-router` moves a user's tokens within one user-signed call and keeps a capped fee for the deployer.

| Crate | Kind | What it does |
| --- | --- | --- |
| `venue-registry` | Contract | Admin-curated list of venues (SDEX, Classic pools, Soroban AMMs) with status and the AMM contract address. Pausing a venue removes it from `routable_venues` for every client at once |
| `risk-guard` | Contract | Each owner's risk limits per pair, plus a kill switch. `check_quote` tells anyone whether a proposed quote fits the owner's limits. Only the owner can change limits, so a bot or AI agent can ask but never loosen |
| `swap-router` | Contract | Executes a user-signed swap through an admin-approved venue adapter, enforces minimum received and a deadline, and keeps a fee of at most 50 bps for the deployer. See [docs/swaps.md](../docs/swaps.md) |
| `tidemind-math` | Library | Checked 7-decimal fixed-point math: bps, minimum received, spread, constant product output, shortfall. No panics: bad input returns `None` |

## Build and test

Unit tests need only Rust 1.91 or newer:

```bash
cd contracts && cargo test
```

Building the `.wasm` files needs the `wasm32v1-none` target and Stellar CLI 30 or newer. `soroban-sdk` 30 refuses a plain `cargo build` for wasm, because the CLI post-processes the contract spec during the build. Install the CLI from https://github.com/stellar/stellar-cli/releases or with `cargo install --locked stellar-cli`, then:

```bash
rustup target add wasm32v1-none
```

```bash
cd contracts && stellar contract build
```

The `.wasm` files land in `contracts/target/wasm32v1-none/release/`. CI builds them with the official `stellar/stellar-cli` action.

## Deploy to testnet

**1. Create a testnet identity once.** Every deploy command signs with a Stellar CLI identity. This creates one named `me`, keeps its key in your local Stellar CLI config, and funds it with free testnet XLM from Friendbot:

```bash
stellar keys generate me --network testnet --fund
```

Check it exists with `stellar keys ls` and see its address with `stellar keys address me`. If a deploy fails with `invalid signing key or identity name`, this step was skipped.

**2. Build, then deploy from the `contracts` folder:**

```bash
stellar contract build
```

```bash
stellar contract deploy --wasm target/wasm32v1-none/release/venue_registry.wasm --source me --network testnet -- --admin me
```

```bash
stellar contract deploy --wasm target/wasm32v1-none/release/risk_guard.wasm --source me --network testnet
```

The swap router takes its admin and starting fee in bps (at most 50):

```bash
stellar contract deploy --wasm target/wasm32v1-none/release/swap_router.wasm --source me --network testnet -- --admin me --fee_bps 10
```

The app does not call these contracts yet: Classic swaps run as path payments (see [docs/swaps.md](../docs/swaps.md)). Phase 3's live adapters will read `routable_venues`, and Phase 5's quoting agent will run every proposal through `check_quote` (via RPC `simulateTransaction`, which costs nothing) before showing it.

## Design notes

**venue-registry**

- The constructor sets the admin. Admin handover is two steps (`propose_admin`, then `accept_admin` signed by the new admin), so a typo cannot lock the registry.
- Soroban AMM venues must carry a contract address; SDEX and Classic pool venues must not. Fees above 10,000 bps are rejected.
- At most 64 venues, so `venues()` stays bounded.
- Events: `venue_upserted`, `venue_status`, `venue_removed`, `admin_changed`.

**risk-guard**

- Limits are keyed by `(owner, pair)`. `pair` is a short symbol such as `xlm_usdc`.
- `set_limits`, `set_halted` and `clear_limits` require the owner's signature. `check_quote` and `state` need none and change nothing.
- Updating limits keeps the halt flag; only `set_halted(false)` lifts a halt.
- Checks, in order: halted, valid quote (bid below ask, positive size), spread band, order size, absolute inventory after fill, daily loss. The first failure is returned as a typed error.
- Spread is measured against the bid/ask midpoint and rounded up, so a quote is never judged tighter than it is.
- Events: `limits_set`, `halted`, `limits_cleared`.

**swap-router**

- `swap(user, venue, token_in, token_out, amount_in, min_out, deadline)` requires the user's signature. It takes `fee_bps` of the input (rounded down, in the user's favour) into the router, sends the rest to the venue's approved adapter, and fails the whole call if less than `min_out` reached the user, measured from the user's balance rather than the adapter's word.
- `MAX_FEE_BPS = 50` is a constant: the constructor and `set_fee_bps` refuse anything higher.
- Fees accrue in the router (a contract address needs no trustline for any token). `withdraw_fees` is admin-only; for a classic asset the destination needs a trustline.
- Adapters implement `VenueAdapter::swap_exact_in`. Only admin-approved adapters can be called; `set_paused` stops all swaps.
- Errors: `FeeTooHigh`, `NoPendingAdmin`, `UnknownVenue`, `DeadlinePassed`, `InvalidAmount`, `SameToken`, `SlippageExceeded`, `Paused`, `InsufficientFees`.
- Events: `swapped`, `fee_set`, `adapter_set`, `paused`, `fees_withdrawn`, `admin_changed`.
- Tests use a fixed-rate mock adapter and one that short-changes the user. Real Soroswap and Aquarius adapters, multi-hop and split calls are open issues.

**Storage and TTL.** Venue and limit records live in persistent storage and their TTL is extended on every write and read, so they stay live while in use.

## Not here yet

- No real venue adapters for `swap-router` yet, and no multi-hop or split calls in one invocation. Both are open issues. The router should get an external review before any mainnet deployment.
- No TypeScript bindings. `stellar contract bindings typescript` can generate them once the app reads these contracts.
