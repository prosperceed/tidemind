-- Reverses 0002_wallet_auth.sql. Signs every wallet out and drops pending
-- sign-in challenges. Wallet profiles stay. Run by hand:
--   psql "$DATABASE_URL" -f db/migrations/down/0002_wallet_auth.down.sql

BEGIN;
DROP TABLE IF EXISTS "wallet_sessions";
DROP TABLE IF EXISTS "wallet_challenges";
COMMIT;
