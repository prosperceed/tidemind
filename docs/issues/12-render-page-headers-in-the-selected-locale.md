# Render page headers in the selected locale

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `i18n`, `complexity: medium`

## Context

The locale preference is stored per browser, but server components render page titles and descriptions with the default English translator (see `docs/i18n.md`).

## Acceptance criteria

- [ ] Persist the locale in a cookie as well as local storage
- [ ] Server components read it inside a Suspense boundary, as Next.js 16 requires for runtime data with Cache Components
- [ ] The landing page stays static
- [ ] No layout shift when the locale is English

## Files or modules to touch

- `apps/web/lib/i18n/`
- `apps/web/lib/preferences.ts`
- `apps/web/components/layout/page-header.tsx`

## Test expectations

Unit test for cookie parsing; component test that `PageHeader` renders the translated title for a non-default locale.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
