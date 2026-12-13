-- Reverses 0003_swap_preparations.sql. Swaps prepared but not yet submitted
-- can no longer be submitted. Run by hand:
--   psql "$DATABASE_URL" -f db/migrations/down/0003_swap_preparations.down.sql

BEGIN;
DROP TABLE IF EXISTS "swap_preparations";
COMMIT;
