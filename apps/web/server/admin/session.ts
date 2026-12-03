import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { ADMIN_ROLE_RANK, type AdminMe, type AdminRole, type AdminUser } from "@tidemind/schemas";
import { getServerEnv } from "../env";
import { ApiFailure } from "../http/errors";
import { assertSameOrigin, readCookie } from "../http/origin";

export { assertSameOrigin };
import { getAdminStore } from "./registry";
import type { AdminStore, AdminUserRecord, SessionRecord } from "./store";

export const SESSION_COOKIE = "tm_admin_session";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const SESSION_IDLE_MS = 2 * 60 * 60 * 1000;
const TOUCH_EVERY_MS = 5 * 60 * 1000;

export type AdminContext = {
  store: AdminStore;
  user: AdminUserRecord;
  session: SessionRecord;
};

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function toPublicUser(user: AdminUserRecord): AdminUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toMe(context: Pick<AdminContext, "store" | "user" | "session">): AdminMe {
  return { user: toPublicUser(context.user), sessionExpiresAt: context.session.expiresAt.toISOString(), storage: context.store.kind };
}

function cookieAttributes(maxAgeSeconds: number): string {
  const secure = getServerEnv().NODE_ENV === "production" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${secure}`;
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; ${cookieAttributes(Math.floor(SESSION_TTL_MS / 1000))}`;
}

export function clearedSessionCookie(): string {
  return `${SESSION_COOKIE}=; ${cookieAttributes(0)}`;
}

export function readSessionToken(request: Request): string | null {
  return readCookie(request, SESSION_COOKIE);
}

export async function requireStore(): Promise<AdminStore> {
  const store = await getAdminStore();
  if (!store) {
    throw new ApiFailure("NOT_CONFIGURED", "The admin area needs a database. Set DATABASE_URL, run pnpm db:migrate, then pnpm admin:create.");
  }
  return store;
}

/** Resolves the signed-in admin from the session cookie, or throws UNAUTHORIZED. */
export async function authenticate(request: Request, now = new Date()): Promise<AdminContext> {
  const store = await requireStore();
  const token = readSessionToken(request);
  if (!token) throw new ApiFailure("UNAUTHORIZED", "Sign in to continue");

  const session = await store.findSession(hashToken(token));
  const expired = !session || session.expiresAt <= now || now.getTime() - session.lastSeenAt.getTime() > SESSION_IDLE_MS;
  if (expired) {
    if (session) await store.deleteSession(session.tokenHash);
    throw new ApiFailure("UNAUTHORIZED", "Your session has ended. Sign in again.");
  }

  const user = await store.findUserById(session.userId);
  if (!user || user.status !== "active") {
    await store.deleteSession(session.tokenHash);
    throw new ApiFailure("UNAUTHORIZED", "Sign in to continue");
  }

  if (now.getTime() - session.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
    await store.touchSession(session.id, now);
  }
  return { store, user, session };
}

type RequireOptions = {
  /** Allow the call even while the user still has a temporary password. */
  allowPendingPasswordChange?: boolean;
};

/** Authenticates, enforces the minimum role and the same-origin rule for writes. */
export async function requireAdmin(request: Request, minRole: AdminRole, options: RequireOptions = {}): Promise<AdminContext> {
  assertSameOrigin(request);
  const context = await authenticate(request);
  if (context.user.mustChangePassword && !options.allowPendingPasswordChange) {
    throw new ApiFailure("FORBIDDEN", "Change your temporary password before continuing");
  }
  if (ADMIN_ROLE_RANK[context.user.role] < ADMIN_ROLE_RANK[minRole]) {
    throw new ApiFailure("FORBIDDEN", `This needs the ${minRole} role`);
  }
  return context;
}
