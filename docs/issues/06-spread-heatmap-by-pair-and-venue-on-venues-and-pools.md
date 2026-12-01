# Spread heatmap by pair and venue on Venues and Pools

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `charts`, `complexity: medium`

## Context

The pools table shows one row per pool. A pair by venue heatmap of spread would show at a glance where liquidity is thin.

## Acceptance criteria

- [ ] Heatmap panel above the pools table: rows are pairs, columns are venues, cells colored on a sequential scale from the accent ramp
- [ ] Empty cells (no pool) are visibly different from wide spreads
- [ ] Each cell has an accessible name like "XLM/USDC on SDEX: 4.0 bps"
- [ ] Built only from the existing `/api/pools` response

## Files or modules to touch

- `apps/web/components/charts/heatmap.tsx`
- `apps/web/features/venues/venues-view.tsx`

## Test expectations

Component tests for color bucketing, empty cells and accessible names.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
