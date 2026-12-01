# Localize validation messages on the Quoting Agent form

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `i18n`, `complexity: trivial`, `good first issue`

## Context

Field errors on the quoting forms come straight from Zod messages, which are English and technical ("Too small: expected number to be >=1").

## Acceptance criteria

- [ ] Map each field and issue code to a message in `en.json`, for example "Enter between 1 and 2,000 bps"
- [ ] Limits that relate to each other (min spread above max spread) show a clear combined message
- [ ] No raw Zod text reaches the UI

## Files or modules to touch

- `apps/web/features/quoting/quoting-console.tsx`
- `apps/web/features/quoting/quoting-form.tsx`
- `apps/web/locales/en.json`

## Test expectations

Component test that entering an out-of-range spread shows the localized message.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
