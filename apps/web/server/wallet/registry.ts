import "server-only";
import { getServerEnv, type ServerEnv } from "../env";
import { MemoryWalletAuthStore } from "./memory-store";
import { PostgresWalletAuthStore } from "./postgres-store";
import type { WalletAuthStore } from "./store";

let configured: { env: ServerEnv; store: WalletAuthStore | null } | null = null;
let override: WalletAuthStore | null | undefined;

/**
 * Wallet sign-ins live in Postgres when DATABASE_URL is set. Without a
 * database, development keeps them in memory (lost on restart) and production
 * has no store, so sign-in answers NOT_CONFIGURED.
 */
export function getWalletAuthStore(): WalletAuthStore | null {
  if (override !== undefined) return override;
  const env = getServerEnv();
  if (configured?.env === env) return configured.store;
  // Keep the same store when only unrelated env values changed, so sessions survive.
  const previous = configured?.store ?? null;
  let store: WalletAuthStore | null;
  if (env.DATABASE_URL) {
    store = previous?.kind === "postgres" && configured?.env.DATABASE_URL === env.DATABASE_URL ? previous : new PostgresWalletAuthStore(env.DATABASE_URL);
  } else if (env.NODE_ENV !== "production") {
    store = previous?.kind === "memory" ? previous : new MemoryWalletAuthStore();
  } else {
    store = null;
  }
  configured = { env, store };
  return store;
}

/** Pins the store for tests. Pass undefined to go back to the env-based choice. */
export function setWalletAuthStoreForTests(next: WalletAuthStore | null | undefined): void {
  override = next;
}
