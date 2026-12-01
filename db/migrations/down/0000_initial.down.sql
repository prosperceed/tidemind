-- Reverses 0000_initial.sql. Destroys all Tidemind data. Run only against a
-- database you mean to reset:
--   psql "$DATABASE_URL" -f db/migrations/down/0000_initial.down.sql
-- Drizzle records applied migrations in drizzle.__drizzle_migrations; the last
-- statement removes that record so `pnpm db:migrate` can re-apply cleanly.

BEGIN;

DROP TABLE IF EXISTS "ai_requests";
DROP TABLE IF EXISTS "ai_cache";
DROP TABLE IF EXISTS "agent_configs";
DROP TABLE IF EXISTS "alerts";
DROP TABLE IF EXISTS "simulation_results";
DROP TABLE IF EXISTS "simulations";
DROP TABLE IF EXISTS "saved_routes";
DROP TABLE IF EXISTS "wallet_profiles";
DROP TABLE IF EXISTS "quote_snapshots";
DROP TABLE IF EXISTS "depth_snapshots";
DROP TABLE IF EXISTS "pools";
DROP TABLE IF EXISTS "venues";
DROP TABLE IF EXISTS "assets";

DROP TYPE IF EXISTS "public"."venue_status";
DROP TYPE IF EXISTS "public"."venue_kind";
DROP TYPE IF EXISTS "public"."text_origin";
DROP TYPE IF EXISTS "public"."simulation_status";
DROP TYPE IF EXISTS "public"."simulation_kind";
DROP TYPE IF EXISTS "public"."severity";
DROP TYPE IF EXISTS "public"."pool_model";
DROP TYPE IF EXISTS "public"."network";
DROP TYPE IF EXISTS "public"."asset_kind";
DROP TYPE IF EXISTS "public"."alert_kind";
DROP TYPE IF EXISTS "public"."ai_origin";

DELETE FROM "drizzle"."__drizzle_migrations"
WHERE "hash" IN (SELECT "hash" FROM "drizzle"."__drizzle_migrations" ORDER BY "created_at" DESC LIMIT 1);

COMMIT;
