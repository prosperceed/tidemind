# Candlestick chart component

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `charts`, `complexity: medium`

## Context

The chart library has line, depth, stacked bar, meter and sparkline charts. Pair detail views need OHLC candles. The live Horizon client already calls `GET /trade_aggregations` (hourly buckets with open, high, low, close and volume) for 24-hour volume, so the data source exists; this issue is the chart component.

## Acceptance criteria

- [ ] `CandlestickChart` in `components/charts/` takes `{ t, open, high, low, close, volume }[]`
- [ ] Uses the shared scales, measures its container, and follows the line chart's keyboard readout pattern (arrow keys, live region)
- [ ] Up and down candles use `--color-positive` and `--color-negative`
- [ ] Documented in `docs/extending.md`

## Files or modules to touch

- `apps/web/components/charts/candlestick-chart.tsx`
- `docs/extending.md`

## Test expectations

Component tests: renders one candle per point, exposes an accessible label, and the readout announces OHLC values when arrowing.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
