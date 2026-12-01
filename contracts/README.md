# Tidemind Soroban contracts

Rust contracts for the Stellar network, built on `soroban-sdk` 30. None of them hold funds, move funds or call other contracts. They keep on-chain the two rules Tidemind cares most about: which venues the router may use, and which quotes a market maker's own limits allow.

| Crate | Kind | What it does |
| --- | --- | --- |
| `venue-registry` | Contract | Admin-curated list of venues (SDEX, Classic pools, Soroban AMMs) with status and the AMM contract address. Pausing a venue removes it from `routable_venues` for every client at once |
| `risk-guard` | Contract | Each owner's risk limits per pair, plus a kill switch. `check_quote` tells anyone whether a proposed quote fits the owner's limits. Only the owner can change limits, so a bot or AI agent can ask but never loosen |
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

Using the Stellar CLI with a funded testnet identity (`stellar keys generate --network testnet me --fund`):

```bash
stellar contract deploy --wasm target/wasm32v1-none/release/venue_registry.wasm --source me --network testnet -- --admin me
```

```bash
stellar contract deploy --wasm target/wasm32v1-none/release/risk_guard.wasm --source me --network testnet
```

Nothing in the app reads these contracts yet. Phase 3's live adapters will read `routable_venues`, and Phase 5's quoting agent will run every proposal through `check_quote` (via RPC `simulateTransaction`, which costs nothing) before showing it.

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

**Storage and TTL.** Venue and limit records live in persistent storage and their TTL is extended on every write and read, so they stay live while in use.

## Not here yet

- No router or executor contract. A contract that executes swaps would move user funds, and the venue contract interfaces it would call are not all confirmed in their own docs yet (see `docs/research.md`). It is planned only after an external review.
- No TypeScript bindings. `stellar contract bindings typescript` can generate them once the app reads these contracts.
