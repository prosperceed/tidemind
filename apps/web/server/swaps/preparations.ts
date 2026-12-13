import "server-only";
import { ApiFailure } from "../http/errors";
import { getWalletAuthStore } from "../wallet/registry";
import type { WalletAuthStore } from "../wallet/store";

/**
 * Unsigned transactions this server prepared, by hash, until they expire.
 * Submit only relays a transaction found here for the same wallet, so the
 * endpoint cannot be used to push arbitrary transactions to Horizon.
 *
 * They live in the wallet store: Postgres when DATABASE_URL is set, so a swap
 * prepared on one server instance can be submitted through another (as on
 * serverless hosting), and memory in local development without a database.
 */
function store(): WalletAuthStore {
  const current = getWalletAuthStore();
  if (!current) throw new ApiFailure("NOT_CONFIGURED", "Swaps need a database on this server");
  return current;
}

export async function rememberPreparation(hash: string, address: string, expiresAt: number, now = Date.now()): Promise<void> {
  await store().rememberSwapPreparation({ hash, publicKey: address, expiresAt: new Date(expiresAt) }, new Date(now));
}

/** Removes the preparation and returns true when it belongs to `address` and has not expired. */
export async function takePreparation(hash: string, address: string, now = Date.now()): Promise<boolean> {
  return store().takeSwapPreparation(hash, address, new Date(now));
}
