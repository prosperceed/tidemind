import type { Network } from "@tidemind/schemas";
import type { ChallengeRecord, WalletAuthStore, WalletSessionRecord } from "./store";

type Profile = { id: string; publicKey: string; network: Network; lastSeenAt: Date };

/** In-memory wallet auth for local development and tests. Everything is lost on restart. */
export class MemoryWalletAuthStore implements WalletAuthStore {
  readonly kind = "memory" as const;
  private readonly challenges = new Map<string, ChallengeRecord & { usedAt: Date | null }>();
  private readonly profiles = new Map<string, Profile>();
  private readonly sessions = new Map<string, WalletSessionRecord>();
  private readonly swapPreparations = new Map<string, { publicKey: string; expiresAt: Date }>();

  async createChallenge(input: Omit<ChallengeRecord, "id">, now: Date) {
    for (const [id, challenge] of this.challenges) {
      if (challenge.expiresAt <= now) this.challenges.delete(id);
    }
    const record = { ...input, id: crypto.randomUUID() };
    this.challenges.set(record.id, { ...record, usedAt: null });
    return record;
  }

  async consumeChallenge(id: string, now: Date) {
    const challenge = this.challenges.get(id);
    if (!challenge || challenge.usedAt || challenge.expiresAt <= now) return null;
    challenge.usedAt = now;
    const { usedAt: _used, ...record } = challenge;
    return record;
  }

  async upsertProfile(publicKey: string, network: Network, now: Date) {
    const key = `${publicKey}:${network}`;
    const existing = this.profiles.get(key);
    if (existing) {
      existing.lastSeenAt = now;
      return existing.id;
    }
    const profile = { id: crypto.randomUUID(), publicKey, network, lastSeenAt: now };
    this.profiles.set(key, profile);
    return profile.id;
  }

  async createSession(input: { tokenHash: string; profileId: string; expiresAt: Date }, now: Date) {
    const profile = [...this.profiles.values()].find((entry) => entry.id === input.profileId);
    if (!profile) throw new Error("Unknown wallet profile");
    const record: WalletSessionRecord = {
      id: crypto.randomUUID(),
      tokenHash: input.tokenHash,
      profileId: profile.id,
      publicKey: profile.publicKey,
      network: profile.network,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: input.expiresAt,
    };
    this.sessions.set(record.tokenHash, record);
    return record;
  }

  async findSession(tokenHash: string) {
    const session = this.sessions.get(tokenHash);
    return session ? { ...session } : null;
  }

  async touchSession(id: string, now: Date) {
    for (const session of this.sessions.values()) {
      if (session.id === id) session.lastSeenAt = now;
    }
  }

  async deleteSession(tokenHash: string) {
    this.sessions.delete(tokenHash);
  }

  async countProfiles() {
    return new Set([...this.profiles.values()].map((profile) => profile.publicKey)).size;
  }

  async rememberSwapPreparation(input: { hash: string; publicKey: string; expiresAt: Date }, now: Date) {
    this.pruneSwapPreparations(now);
    this.swapPreparations.set(input.hash, { publicKey: input.publicKey, expiresAt: input.expiresAt });
  }

  async takeSwapPreparation(hash: string, publicKey: string, now: Date) {
    this.pruneSwapPreparations(now);
    const entry = this.swapPreparations.get(hash);
    if (!entry || entry.publicKey !== publicKey) return false;
    this.swapPreparations.delete(hash);
    return true;
  }

  private pruneSwapPreparations(now: Date) {
    for (const [hash, entry] of this.swapPreparations) {
      if (entry.expiresAt <= now) this.swapPreparations.delete(hash);
    }
  }
}
