# Simulator

Ledger replay and backtests. Planned for Phase 5.

Today the backtest runs in `apps/web/server/data/services/simulator.ts`: it prices a trade against fixture pools and replays it along a seeded depth path. Results are labelled `dataset.source: "fixture"`.

Phase 5 replaces the dataset with real history. Stellar RPC keeps only about seven days of data, so replay will read exported ledger history (Galexie or Hubble, see `docs/research.md`) and stored `depth_snapshots`. The request and result schemas (`BacktestConfigSchema`, `BacktestResultSchema`) stay the same, so the Simulator screen does not change.
