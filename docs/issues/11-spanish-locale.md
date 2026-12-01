# Spanish locale

**Complexity:** Medium  
**Good first issue:** Yes  
**Suggested labels:** `i18n`, `complexity: medium`, `good first issue`

## Context

English is complete in `apps/web/locales/en.json`. Adding a second locale proves the i18n setup and widens the audience; Spanish covers many Latin American users of local-currency pairs.

## Acceptance criteria

- [ ] `es.json` with every key translated, placeholders unchanged
- [ ] Registered in `lib/i18n/index.ts` with label `Espanol`
- [ ] Financial terms (spread, slippage, depth) checked by a fluent speaker in the PR

## Files or modules to touch

- `apps/web/locales/es.json`
- `apps/web/lib/i18n/index.ts`

## Test expectations

A unit test that `es.json` has exactly the same keys and placeholders as `en.json`; make it generic so every future locale is checked.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
