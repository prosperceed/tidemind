import { and, countDistinct, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { createDb, swapPreparations, walletChallenges, walletProfiles, walletSessions, type Database } from "@tidemind/db";
import type { Network } from "@tidemind/schemas";
import type { ChallengeRecord, WalletAuthStore, WalletSessionRecord } from "./store";

/**
 * Wallet auth on Neon Postgres. Tables come from db/migrations/0002_wallet_auth.sql
 * and 0003_swap_preparations.sql.
 */
export class PostgresWalletAuthStore implements WalletAuthStore {
  readonly kind = "postgres" as const;
  private readonly db: Database;

  constructor(databaseUrl: string) {
    this.db = createDb(databaseUrl);
  }

  async createChallenge(input: Omit<ChallengeRecord, "id">, now: Date) {
    await this.db.delete(walletChallenges).where(lt(walletChallenges.expiresAt, now));
    const [row] = await this.db
      .insert(walletChallenges)
      .values({ publicKey: input.publicKey, network: input.network, message: input.message, expiresAt: input.expiresAt })
      .returning({ id: walletChallenges.id });
    if (!row) throw new Error("Challenge insert returned no row");
    return { ...input, id: row.id };
  }

  async consumeChallenge(id: string, now: Date) {
    const [row] = await this.db
      .update(walletChallenges)
      .set({ usedAt: now })
      .where(and(eq(walletChallenges.id, id), isNull(walletChallenges.usedAt), gt(walletChallenges.expiresAt, now)))
      .returning();
    if (!row) return null;
    return { id: row.id, publicKey: row.publicKey, network: row.network, message: row.message, expiresAt: row.expiresAt };
  }

  async upsertProfile(publicKey: string, network: Network, now: Date) {
    const [row] = await this.db
      .insert(walletProfiles)
      .values({ publicKey, network, lastSeenAt: now })
      .onConflictDoUpdate({ target: [walletProfiles.publicKey, walletProfiles.network], set: { lastSeenAt: now } })
      .returning({ id: walletProfiles.id });
    if (!row) throw new Error("Profile upsert returned no row");
    return row.id;
  }

  async createSession(input: { tokenHash: string; profileId: string; expiresAt: Date }, now: Date) {
    await this.db.delete(walletSessions).where(lt(walletSessions.expiresAt, now));
    await this.db
      .insert(walletSessions)
      .values({ walletProfileId: input.profileId, tokenHash: input.tokenHash, expiresAt: input.expiresAt, createdAt: now, lastSeenAt: now });
    const session = await this.findSession(input.tokenHash);
    if (!session) throw new Error("Session insert was not readable");
    return session;
  }

  async findSession(tokenHash: string): Promise<WalletSessionRecord | null> {
    const [row] = await this.db
      .select({
        id: walletSessions.id,
        tokenHash: walletSessions.tokenHash,
        profileId: walletSessions.walletProfileId,
        publicKey: walletProfiles.publicKey,
        network: walletProfiles.network,
        createdAt: walletSessions.createdAt,
        lastSeenAt: walletSessions.lastSeenAt,
        expiresAt: walletSessions.expiresAt,
      })
      .from(walletSessions)
      .innerJoin(walletProfiles, eq(walletProfiles.id, walletSessions.walletProfileId))
      .where(eq(walletSessions.tokenHash, tokenHash))
      .limit(1);
    return row ?? null;
  }

  async touchSession(id: string, now: Date) {
    await this.db.update(walletSessions).set({ lastSeenAt: now }).where(eq(walletSessions.id, id));
    await this.db
      .update(walletProfiles)
      .set({ lastSeenAt: now })
      .where(sql`${walletProfiles.id} = (select ${walletSessions.walletProfileId} from ${walletSessions} where ${walletSessions.id} = ${id})`);
  }

  async deleteSession(tokenHash: string) {
    await this.db.delete(walletSessions).where(eq(walletSessions.tokenHash, tokenHash));
  }

  async countProfiles() {
    const [row] = await this.db.select({ value: countDistinct(walletProfiles.publicKey) }).from(walletProfiles);
    return Number(row?.value ?? 0);
  }

  async rememberSwapPreparation(input: { hash: string; publicKey: string; expiresAt: Date }, now: Date) {
    await this.db.delete(swapPreparations).where(lt(swapPreparations.expiresAt, now));
    await this.db
      .insert(swapPreparations)
      .values({ hash: input.hash, publicKey: input.publicKey, expiresAt: input.expiresAt, createdAt: now })
      .onConflictDoNothing();
  }

  async takeSwapPreparation(hash: string, publicKey: string, now: Date) {
    const rows = await this.db
      .delete(swapPreparations)
      .where(and(eq(swapPreparations.hash, hash), eq(swapPreparations.publicKey, publicKey), gt(swapPreparations.expiresAt, now)))
      .returning({ hash: swapPreparations.hash });
    return rows.length > 0;
  }
}
