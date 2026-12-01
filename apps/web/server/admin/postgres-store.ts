import { and, desc, eq, gte, lt, ne, sql, type SQL } from "drizzle-orm";
import {
  adminSessions,
  adminUsers,
  aiRequests,
  appSettings,
  auditLog,
  createDb,
  venueOverrides,
  type Database,
} from "@tidemind/db";
import { AuditActionSchema, type AiOrigin, type AuditAction } from "@tidemind/schemas";
import type {
  AdminStore,
  AdminUserPatch,
  AdminUserRecord,
  AiRequestInput,
  AuditInput,
  AuditMetadata,
  AuditRecord,
  SessionRecord,
} from "./store";

type UserRow = typeof adminUsers.$inferSelect;

function toUser(row: UserRow): AdminUserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    status: row.status,
    passwordHash: row.passwordHash,
    mustChangePassword: row.mustChangePassword,
    failedAttempts: row.failedAttempts,
    lockedUntil: row.lockedUntil,
    lastLoginAt: row.lastLoginAt,
    createdAt: row.createdAt,
  };
}

function toMetadata(value: unknown): AuditMetadata {
  if (typeof value !== "object" || value === null) return {};
  const out: AuditMetadata = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry === null || ["string", "number", "boolean"].includes(typeof entry)) out[key] = entry as string | number | boolean | null;
  }
  return out;
}

/** Admin store on Neon Postgres through Drizzle. Tables come from db/migrations/0001_admin.sql. */
export class PostgresAdminStore implements AdminStore {
  readonly kind = "postgres" as const;
  private readonly db: Database;

  constructor(databaseUrl: string) {
    this.db = createDb(databaseUrl);
  }

  async ping() {
    const started = performance.now();
    await this.db.execute(sql`select 1`);
    return Math.round(performance.now() - started);
  }

  async listUsers() {
    const rows = await this.db.select().from(adminUsers).orderBy(adminUsers.createdAt);
    return rows.map(toUser);
  }

  async findUserByEmail(email: string) {
    const [row] = await this.db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
    return row ? toUser(row) : null;
  }

  async findUserById(id: string) {
    const [row] = await this.db.select().from(adminUsers).where(eq(adminUsers.id, id)).limit(1);
    return row ? toUser(row) : null;
  }

  async createUser(input: Pick<AdminUserRecord, "email" | "name" | "role" | "passwordHash" | "mustChangePassword">) {
    const [row] = await this.db.insert(adminUsers).values(input).returning();
    if (!row) throw new Error("Insert returned no row");
    return toUser(row);
  }

  async updateUser(id: string, patch: AdminUserPatch) {
    const [row] = await this.db
      .update(adminUsers)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(adminUsers.id, id))
      .returning();
    return row ? toUser(row) : null;
  }

  async createSession(input: { userId: string; tokenHash: string; userAgent: string | null; expiresAt: Date }): Promise<SessionRecord> {
    const [row] = await this.db.insert(adminSessions).values(input).returning();
    if (!row) throw new Error("Insert returned no row");
    return { id: row.id, userId: row.userId, tokenHash: row.tokenHash, lastSeenAt: row.lastSeenAt, expiresAt: row.expiresAt };
  }

  async findSession(tokenHash: string) {
    const [row] = await this.db.select().from(adminSessions).where(eq(adminSessions.tokenHash, tokenHash)).limit(1);
    return row ? { id: row.id, userId: row.userId, tokenHash: row.tokenHash, lastSeenAt: row.lastSeenAt, expiresAt: row.expiresAt } : null;
  }

  async touchSession(id: string, lastSeenAt: Date) {
    await this.db.update(adminSessions).set({ lastSeenAt }).where(eq(adminSessions.id, id));
  }

  async deleteSession(tokenHash: string) {
    await this.db.delete(adminSessions).where(eq(adminSessions.tokenHash, tokenHash));
  }

  async deleteUserSessions(userId: string, exceptSessionId?: string) {
    const conditions: SQL[] = [eq(adminSessions.userId, userId)];
    if (exceptSessionId) conditions.push(ne(adminSessions.id, exceptSessionId));
    await this.db.delete(adminSessions).where(and(...conditions));
  }

  async recordAudit(entry: AuditInput) {
    await this.db.insert(auditLog).values({
      actorId: entry.actorId,
      actorEmail: entry.actorEmail,
      action: entry.action,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      metadata: entry.metadata ?? {},
    });
  }

  async listAudit(query: { action?: AuditAction; before?: number; limit: number }): Promise<AuditRecord[]> {
    const conditions: SQL[] = [];
    if (query.action) conditions.push(eq(auditLog.action, query.action));
    if (query.before !== undefined) conditions.push(lt(auditLog.id, query.before));
    const rows = await this.db
      .select()
      .from(auditLog)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(auditLog.id))
      .limit(query.limit);
    return rows.flatMap((row) => {
      const action = AuditActionSchema.safeParse(row.action);
      if (!action.success) return [];
      return [
        {
          id: row.id,
          actorId: row.actorId,
          actorEmail: row.actorEmail,
          action: action.data,
          targetType: row.targetType,
          targetId: row.targetId,
          metadata: toMetadata(row.metadata),
          createdAt: row.createdAt,
        },
      ];
    });
  }

  async getSetting(key: string) {
    const [row] = await this.db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);
    return row?.value ?? null;
  }

  async setSetting(key: string, value: unknown, updatedBy: string | null) {
    await this.db
      .insert(appSettings)
      .values({ key, value, updatedBy })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedBy, updatedAt: new Date() } });
  }

  async listVenueOverrides() {
    return this.db.select().from(venueOverrides);
  }

  async setVenueOverride(record: { venueId: string; status: "active" | "degraded" | "offline"; reason: string; updatedBy: string }) {
    await this.db
      .insert(venueOverrides)
      .values(record)
      .onConflictDoUpdate({ target: venueOverrides.venueId, set: { ...record, updatedAt: new Date() } });
  }

  async clearVenueOverride(venueId: string) {
    const rows = await this.db.delete(venueOverrides).where(eq(venueOverrides.venueId, venueId)).returning({ venueId: venueOverrides.venueId });
    return rows.length > 0;
  }

  async recordAiRequest(entry: AiRequestInput) {
    await this.db.insert(aiRequests).values({ ...entry, cacheHit: entry.origin === "cache" });
  }

  async listAiRequests(limit: number) {
    const rows = await this.db.select().from(aiRequests).orderBy(desc(aiRequests.id)).limit(limit);
    return rows.map((row) => ({
      id: row.id,
      agent: row.agent,
      promptVersion: row.promptVersion,
      inputHash: row.inputHash,
      origin: row.origin,
      provider: row.provider,
      model: row.model,
      fallbackReason: (row.fallbackReason as AiRequestInput["fallbackReason"]) ?? null,
      latencyMs: row.latencyMs ?? 0,
      createdAt: row.createdAt,
    }));
  }

  async countAiRequestsSince(since: Date) {
    const rows = await this.db
      .select({ origin: aiRequests.origin, count: sql<number>`count(*)::int` })
      .from(aiRequests)
      .where(gte(aiRequests.createdAt, since))
      .groupBy(aiRequests.origin);
    const counts: Record<AiOrigin, number> = { model: 0, cache: 0, fallback: 0 };
    for (const row of rows) counts[row.origin] = row.count;
    return counts;
  }
}
