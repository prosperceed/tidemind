import "server-only";
import { hashPassword, verifyPassword } from "@tidemind/db";
import type { AdminChangePasswordRequest, AdminLoginRequest, AdminMe } from "@tidemind/schemas";
import { ApiFailure } from "../http/errors";
import { TokenBucketLimiter, clientKey } from "../http/rate-limit";
import { audit } from "./audit";
import {
  SESSION_TTL_MS,
  clearedSessionCookie,
  hashToken,
  newSessionToken,
  readSessionToken,
  requireStore,
  sessionCookie,
  toMe,
  type AdminContext,
} from "./session";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;
const GENERIC_FAILURE = "Email or password is incorrect";

const loginLimiter = new TokenBucketLimiter({ perMinute: 10 });

/** A real hash of a random string, so unknown emails cost the same time as known ones. */
let decoyHash: Promise<string> | null = null;
function decoy(): Promise<string> {
  decoyHash ??= hashPassword(crypto.randomUUID());
  return decoyHash;
}

export async function login(request: Request, input: AdminLoginRequest, now = new Date()): Promise<{ me: AdminMe; cookie: string }> {
  const throttle = loginLimiter.take(clientKey(request));
  if (!throttle.allowed) {
    throw new ApiFailure("RATE_LIMITED", "Too many sign-in attempts. Try again shortly.", { retryAfterSeconds: throttle.retryAfterSeconds });
  }

  const store = await requireStore();
  const user = await store.findUserByEmail(input.email);

  if (user?.lockedUntil && user.lockedUntil > now) {
    const seconds = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 1000);
    throw new ApiFailure("RATE_LIMITED", "Too many failed attempts. Try again later.", { retryAfterSeconds: seconds });
  }

  const valid = await verifyPassword(input.password, user?.passwordHash ?? (await decoy()));
  if (!user || !valid || user.status !== "active") {
    if (user && !valid) {
      const attempts = user.failedAttempts + 1;
      const locked = attempts >= MAX_FAILED_ATTEMPTS;
      await store.updateUser(user.id, {
        failedAttempts: locked ? 0 : attempts,
        lockedUntil: locked ? new Date(now.getTime() + LOCKOUT_MS) : null,
      });
    }
    await store.recordAudit({
      actorId: null,
      actorEmail: null,
      action: "auth.login_failed",
      targetType: "admin_user",
      targetId: user?.id ?? null,
      metadata: { email: input.email },
    });
    throw new ApiFailure("UNAUTHORIZED", GENERIC_FAILURE);
  }

  const token = newSessionToken();
  const session = await store.createSession({
    userId: user.id,
    tokenHash: hashToken(token),
    userAgent: request.headers.get("user-agent")?.slice(0, 200) ?? null,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
  });
  const updated = (await store.updateUser(user.id, { failedAttempts: 0, lockedUntil: null, lastLoginAt: now })) ?? user;
  await audit({ store, user: updated }, "auth.login", { type: "admin_user", id: user.id });
  return { me: toMe({ store, user: updated, session }), cookie: sessionCookie(token) };
}

export async function logout(request: Request, context: AdminContext | null): Promise<string> {
  const token = readSessionToken(request);
  if (context && token) {
    await context.store.deleteSession(hashToken(token));
    await audit(context, "auth.logout", { type: "admin_user", id: context.user.id });
  }
  return clearedSessionCookie();
}

/** Changes the signed-in admin's password and signs out their other sessions. */
export async function changePassword(context: AdminContext, input: AdminChangePasswordRequest): Promise<void> {
  if (!(await verifyPassword(input.currentPassword, context.user.passwordHash))) {
    throw new ApiFailure("VALIDATION_FAILED", "Your current password is incorrect", {
      details: [{ path: "currentPassword", message: "Your current password is incorrect" }],
    });
  }
  await context.store.updateUser(context.user.id, { passwordHash: await hashPassword(input.newPassword), mustChangePassword: false });
  await context.store.deleteUserSessions(context.user.id, context.session.id);
  await audit(context, "account.password_changed", { type: "admin_user", id: context.user.id });
}
