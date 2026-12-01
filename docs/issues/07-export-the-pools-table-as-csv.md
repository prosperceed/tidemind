# Export the pools table as CSV

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `ui`, `complexity: trivial`, `good first issue`

## Context

Users want to take pool data into a spreadsheet. The table data is already on the client.

## Acceptance criteria

- [ ] An Export CSV button in the pools panel header downloads the currently filtered and sorted rows
- [ ] Columns match the table; numbers are raw values, not formatted strings
- [ ] The file name includes the network and date, for example `tidemind-pools-testnet-2026-12-01.csv`
- [ ] A note in the CSV header row says the data is fixture data when `meta.source` is `fixture`

## Files or modules to touch

- `apps/web/features/venues/venues-view.tsx`
- `apps/web/lib/csv.ts`
- `apps/web/locales/en.json`

## Test expectations

Unit test for the CSV builder (quoting, commas in values, header). Component test that the button is present and labelled.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
