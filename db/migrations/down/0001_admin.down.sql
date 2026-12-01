-- Reverses 0001_admin.sql. Deletes every admin account, session, audit
-- entry, runtime setting and venue override. Run by hand:
--   psql "$DATABASE_URL" -f db/migrations/down/0001_admin.down.sql

BEGIN;

DROP TABLE IF EXISTS "venue_overrides";
DROP TABLE IF EXISTS "app_settings";
DROP TABLE IF EXISTS "audit_log";
DROP TABLE IF EXISTS "admin_sessions";
DROP TABLE IF EXISTS "admin_users";

DROP TYPE IF EXISTS "public"."admin_status";
DROP TYPE IF EXISTS "public"."admin_role";

DELETE FROM "drizzle"."__drizzle_migrations"
WHERE "hash" IN (SELECT "hash" FROM "drizzle"."__drizzle_migrations" ORDER BY "created_at" DESC LIMIT 1);

COMMIT;
