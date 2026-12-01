# API tests for method and network handling on every route

**Complexity:** Trivial  
**Good first issue:** Yes  
**Suggested labels:** `api tests`, `complexity: trivial`, `good first issue`

## Context

`defineHandler` rejects wrong methods and validates `?network=`, but only a few routes have tests for it.

## Acceptance criteria

- [ ] One table-driven test file covers every endpoint in `packages/schemas/src/endpoints.ts`
- [ ] Each endpoint returns 405 with `METHOD_NOT_ALLOWED` for the wrong method
- [ ] Each returns 422 for `?network=futurenet`
- [ ] Each echoes the requested network in `meta.network`

## Files or modules to touch

- `apps/web/test/api/contract.test.ts`

## Test expectations

The test itself is the deliverable. Adding a new endpoint without a route handler should make it fail.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
