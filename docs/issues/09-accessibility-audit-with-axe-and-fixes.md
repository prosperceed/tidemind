# Accessibility audit with axe and fixes

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `accessibility`, `complexity: medium`

## Context

Screens were built with labels, landmarks, focus states and keyboard support, but no automated audit runs yet.

## Acceptance criteria

- [ ] Add `axe-core` checks to component tests for the route form, explanation panel, pools table and quoting forms
- [ ] Run a manual keyboard-only pass over all eight screens and fix what fails
- [ ] Record results and any known exceptions in `docs/accessibility.md`

## Files or modules to touch

- `apps/web/test/components/`
- `docs/accessibility.md`

## Test expectations

Each audited component test asserts zero axe violations.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
