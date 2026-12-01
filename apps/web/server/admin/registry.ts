import "server-only";
import { generateTemporaryPassword, hashPassword } from "@tidemind/db";
import { getServerEnv } from "../env";
import { MemoryAdminStore } from "./memory-store";
import { PostgresAdminStore } from "./postgres-store";
import type { AdminStore } from "./store";

let store: AdminStore | null | undefined;
let devSeed: Promise<void> | null = null;

/**
 * Seeds one owner account in the memory store and prints its temporary
 * password to the server console. Development only: env validation refuses
 * ADMIN_STORE=memory in production.
 */
async function seedDevOwner(memory: MemoryAdminStore, email: string) {
  const password = generateTemporaryPassword();
  await memory.createUser({ email, name: "Local admin", role: "owner", passwordHash: await hashPassword(password), mustChangePassword: true });
  console.info(`[tidemind] Admin (memory store, development only): ${email} / ${password}. You will be asked to change it.`);
}

/** The configured admin store, or null when no store is configured. */
export async function getAdminStore(): Promise<AdminStore | null> {
  if (store === undefined) {
    const env = getServerEnv();
    const kind = env.ADMIN_STORE ?? (env.DATABASE_URL ? "postgres" : null);
    if (kind === "memory") {
      const memory = new MemoryAdminStore();
      devSeed = seedDevOwner(memory, env.ADMIN_DEV_EMAIL);
      store = memory;
    } else if (kind === "postgres" && env.DATABASE_URL) {
      store = new PostgresAdminStore(env.DATABASE_URL);
    } else {
      store = null;
    }
  }
  if (devSeed) await devSeed;
  return store;
}

export function setAdminStoreForTests(next: AdminStore | null): void {
  store = next;
  devSeed = null;
}
