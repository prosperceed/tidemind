import "server-only";

type Preparation = { address: string; expiresAt: number };

/**
 * Unsigned transactions this server prepared, by hash, until they expire.
 * Submit only relays a transaction found here for the same wallet, so the
 * endpoint cannot be used to push arbitrary transactions to Horizon.
 * In memory: one server instance only (a shared store is an open issue).
 */
const prepared = new Map<string, Preparation>();

function prune(now: number) {
  for (const [hash, entry] of prepared) {
    if (entry.expiresAt <= now) prepared.delete(hash);
  }
}

export function rememberPreparation(hash: string, address: string, expiresAt: number, now = Date.now()): void {
  prune(now);
  prepared.set(hash, { address, expiresAt });
}

/** Removes and returns the preparation when it belongs to `address` and has not expired. */
export function takePreparation(hash: string, address: string, now = Date.now()): boolean {
  prune(now);
  const entry = prepared.get(hash);
  if (!entry || entry.address !== address) return false;
  prepared.delete(hash);
  return true;
}

export function clearPreparationsForTests(): void {
  prepared.clear();
}
