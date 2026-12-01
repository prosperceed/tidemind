# @tidemind/engine

The routing and pricing core. Planned for Phase 3; not a package yet.

It will take over from the fixture router and pricing math that live in `apps/web/server/data/router` and `apps/web/server/data/pricing` today:

- Fixed-point arithmetic (7 decimal Stellar amounts) instead of floats
- Split optimization across more than two paths
- The same `PoolState` input and `RouteQuote` output, so the API contract does not change

Until then, routing work goes into the fixture router and its tests in `apps/web/test/unit/router.test.ts`.
