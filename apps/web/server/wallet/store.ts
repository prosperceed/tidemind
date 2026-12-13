import type { Network } from "@tidemind/schemas";

export type ChallengeRecord = {
  id: string;
  publicKey: string;
  network: Network;
  message: string;
  expiresAt: Date;
};

export type WalletSessionRecord = {
  id: string;
  tokenHash: string;
  profileId: string;
  publicKey: string;
  network: Network;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
};

/** Persistence for wallet sign-in: one-time challenges, wallet profiles and sessions. */
export interface WalletAuthStore {
  readonly kind: "postgres" | "memory";
  createChallenge(input: Omit<ChallengeRecord, "id">, now: Date): Promise<ChallengeRecord>;
  /** Marks the challenge used and returns it, or null if it is unknown, used or expired. Atomic. */
  consumeChallenge(id: string, now: Date): Promise<ChallengeRecord | null>;
  /** Creates or refreshes the wallet's profile for that network and returns its id. */
  upsertProfile(publicKey: string, network: Network, now: Date): Promise<string>;
  createSession(input: { tokenHash: string; profileId: string; expiresAt: Date }, now: Date): Promise<WalletSessionRecord>;
  findSession(tokenHash: string): Promise<WalletSessionRecord | null>;
  touchSession(id: string, now: Date): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  countProfiles(): Promise<number>;
  /** Records an unsigned swap transaction prepared for `publicKey`, by hash, until `expiresAt`. */
  rememberSwapPreparation(input: { hash: string; publicKey: string; expiresAt: Date }, now: Date): Promise<void>;
  /** Removes the preparation and returns true when it belongs to `publicKey` and has not expired. Atomic. */
  takeSwapPreparation(hash: string, publicKey: string, now: Date): Promise<boolean>;
}
