import type { AiOrigin } from "@tidemind/schemas";
import type {
  AdminStore,
  AdminUserPatch,
  AdminUserRecord,
  AiRequestInput,
  AiRequestRecord,
  AuditInput,
  AuditRecord,
  SessionRecord,
  VenueOverrideRecord,
} from "./store";

/** In-process store for tests and `ADMIN_STORE=memory` development. Everything is lost on restart. */
export class MemoryAdminStore implements AdminStore {
  readonly kind = "memory" as const;
  private readonly users = new Map<string, AdminUserRecord>();
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly audit: AuditRecord[] = [];
  private readonly settings = new Map<string, unknown>();
  private readonly overrides = new Map<string, VenueOverrideRecord>();
  private readonly aiRequests: AiRequestRecord[] = [];
  private nextId = 1;

  async ping() {
    return 0;
  }

  async listUsers() {
    return [...this.users.values()].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async findUserByEmail(email: string) {
    return [...this.users.values()].find((user) => user.email === email) ?? null;
  }

  async findUserById(id: string) {
    return this.users.get(id) ?? null;
  }

  async createUser(input: Pick<AdminUserRecord, "email" | "name" | "role" | "passwordHash" | "mustChangePassword">) {
    const user: AdminUserRecord = {
      ...input,
      id: crypto.randomUUID(),
      status: "active",
      failedAttempts: 0,
      lockedUntil: null,
      lastLoginAt: null,
      createdAt: new Date(),
    };
    this.users.set(user.id, user);
    return user;
  }

  async updateUser(id: string, patch: AdminUserPatch) {
    const user = this.users.get(id);
    if (!user) return null;
    const updated = { ...user, ...patch };
    this.users.set(id, updated);
    return updated;
  }

  async createSession(input: { userId: string; tokenHash: string; userAgent: string | null; expiresAt: Date }) {
    const session: SessionRecord = { id: crypto.randomUUID(), userId: input.userId, tokenHash: input.tokenHash, expiresAt: input.expiresAt, lastSeenAt: new Date() };
    this.sessions.set(session.tokenHash, session);
    return session;
  }

  async findSession(tokenHash: string) {
    return this.sessions.get(tokenHash) ?? null;
  }

  async touchSession(id: string, lastSeenAt: Date) {
    for (const session of this.sessions.values()) if (session.id === id) session.lastSeenAt = lastSeenAt;
  }

  async deleteSession(tokenHash: string) {
    this.sessions.delete(tokenHash);
  }

  async deleteUserSessions(userId: string, exceptSessionId?: string) {
    for (const [hash, session] of this.sessions) {
      if (session.userId === userId && session.id !== exceptSessionId) this.sessions.delete(hash);
    }
  }

  async recordAudit(entry: AuditInput) {
    this.audit.push({
      id: this.nextId++,
      actorId: entry.actorId,
      actorEmail: entry.actorEmail,
      action: entry.action,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      metadata: entry.metadata ?? {},
      createdAt: new Date(),
    });
  }

  async listAudit(query: { action?: string; before?: number; limit: number }) {
    return this.audit
      .filter((entry) => !query.action || entry.action === query.action)
      .filter((entry) => query.before === undefined || entry.id < query.before)
      .sort((a, b) => b.id - a.id)
      .slice(0, query.limit);
  }

  async getSetting(key: string) {
    return this.settings.get(key) ?? null;
  }

  async setSetting(key: string, value: unknown) {
    this.settings.set(key, value);
  }

  async listVenueOverrides() {
    return [...this.overrides.values()];
  }

  async setVenueOverride(record: Omit<VenueOverrideRecord, "updatedAt">) {
    this.overrides.set(record.venueId, { ...record, updatedAt: new Date() });
  }

  async clearVenueOverride(venueId: string) {
    return this.overrides.delete(venueId);
  }

  async recordAiRequest(entry: AiRequestInput) {
    this.aiRequests.push({ ...entry, id: this.nextId++, createdAt: new Date() });
    if (this.aiRequests.length > 1_000) this.aiRequests.shift();
  }

  async listAiRequests(limit: number) {
    return [...this.aiRequests].reverse().slice(0, limit);
  }

  async countAiRequestsSince(since: Date) {
    const counts: Record<AiOrigin, number> = { model: 0, cache: 0, fallback: 0 };
    for (const entry of this.aiRequests) if (entry.createdAt >= since) counts[entry.origin] += 1;
    return counts;
  }
}
