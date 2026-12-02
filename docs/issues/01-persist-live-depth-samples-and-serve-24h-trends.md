# Persist live depth samples and serve 24-hour trends

**Complexity:** Medium  
**Good first issue:** No  
**Suggested labels:** `database`, `live data`, `complexity: medium`

## Context

In live mode, the dashboard's depth trend uses real samples, one every 5 minutes, kept in memory by `DepthHistory` (`apps/web/server/data/live/depth-history.ts`). They vanish on restart and cap at 48 samples, so the dashboard says "Collecting" after every deploy and the depth-trend insight needs an hour of uptime. The `depth_snapshots` table already exists for this.

## Acceptance criteria

- [ ] When `DATABASE_URL` is set, live snapshots write one row per pool to `depth_snapshots` at most every 5 minutes (upsert the matching `pools` rows first)
- [ ] Pair trends read the last 24 hours from the database, bucketed hourly, falling back to the in-memory history when there is no database
- [ ] Writes never block or fail an API request; errors are logged and skipped
- [ ] `docs/architecture.md` and `docs/database.md` describe the new behavior

## Files or modules to touch

- `apps/web/server/data/live/depth-history.ts`
- `apps/web/server/data/services/pairs.ts`
- `db/src/schema.ts` (only if an index is missing)
- `docs/architecture.md`, `docs/database.md`

## Test expectations

Unit tests with a fake store: throttling to one write per 5 minutes, hourly bucketing, fallback to memory without a database, and a write failure not affecting the response.

## Before you start

Comment to be assigned and wait for assignment. Run `pnpm check` before opening the PR, and link it with `Closes #<issue>`. Out of scope: signing, key handling or moving funds.
