import type { AdminRole, AdminUserStatus, AiFallbackReason, AiOrigin, AuditAction, VenueStatus } from "@tidemind/schemas";

export type AdminUserRecord = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  status: AdminUserStatus;
  passwordHash: string;
  mustChangePassword: boolean;
  failedAttempts: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
};

export type AdminUserPatch = Partial<
  Pick<AdminUserRecord, "name" | "role" | "status" | "passwordHash" | "mustChangePassword" | "failedAttempts" | "lockedUntil" | "lastLoginAt">
>;

export type SessionRecord = {
  id: string;
  userId: string;
  tokenHash: string;
  lastSeenAt: Date;
  expiresAt: Date;
};

export type AuditMetadata = Record<string, string | number | boolean | null>;

export type AuditInput = {
  actorId: string | null;
  actorEmail: string | null;
  action: AuditAction;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: AuditMetadata;
};

export type AuditRecord = Required<AuditInput> & { id: number; createdAt: Date };

export type VenueOverrideRecord = {
  venueId: string;
  status: VenueStatus;
  reason: string;
  updatedBy: string;
  updatedAt: Date;
};

export type AiRequestInput = {
  agent: string;
  promptVersion: string;
  inputHash: string;
  origin: AiOrigin;
  provider: string;
  model: string | null;
  fallbackReason: AiFallbackReason | null;
  latencyMs: number;
};

export type AiRequestRecord = AiRequestInput & { id: number; createdAt: Date };

/**
 * Persistence for the admin area. Two implementations: Postgres for real
 * deployments and memory for tests and local development. Services only
 * talk to this interface, so they are tested without a database.
 */
export interface AdminStore {
  readonly kind: "postgres" | "memory";
  /** Round-trip time to the store in milliseconds. */
  ping(): Promise<number>;

  listUsers(): Promise<AdminUserRecord[]>;
  findUserByEmail(email: string): Promise<AdminUserRecord | null>;
  findUserById(id: string): Promise<AdminUserRecord | null>;
  createUser(input: Pick<AdminUserRecord, "email" | "name" | "role" | "passwordHash" | "mustChangePassword">): Promise<AdminUserRecord>;
  updateUser(id: string, patch: AdminUserPatch): Promise<AdminUserRecord | null>;

  createSession(input: { userId: string; tokenHash: string; userAgent: string | null; expiresAt: Date }): Promise<SessionRecord>;
  findSession(tokenHash: string): Promise<SessionRecord | null>;
  touchSession(id: string, lastSeenAt: Date): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteUserSessions(userId: string, exceptSessionId?: string): Promise<void>;

  recordAudit(entry: AuditInput): Promise<void>;
  listAudit(query: { action?: AuditAction; before?: number; limit: number }): Promise<AuditRecord[]>;

  getSetting(key: string): Promise<unknown>;
  setSetting(key: string, value: unknown, updatedBy: string | null): Promise<void>;

  listVenueOverrides(): Promise<VenueOverrideRecord[]>;
  setVenueOverride(record: Omit<VenueOverrideRecord, "updatedAt">): Promise<void>;
  clearVenueOverride(venueId: string): Promise<boolean>;

  recordAiRequest(entry: AiRequestInput): Promise<void>;
  listAiRequests(limit: number): Promise<AiRequestRecord[]>;
  countAiRequestsSince(since: Date): Promise<Record<AiOrigin, number>>;
}
