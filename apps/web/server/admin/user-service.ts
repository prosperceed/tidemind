import "server-only";
import { generateTemporaryPassword, hashPassword } from "@tidemind/db";
import type { AdminCreateUserRequest, AdminTemporaryPassword, AdminUpdateUserRequest, AdminUser } from "@tidemind/schemas";
import { ApiFailure } from "../http/errors";
import { audit } from "./audit";
import { toPublicUser, type AdminContext } from "./session";

async function activeOwnerCount(context: AdminContext): Promise<number> {
  return (await context.store.listUsers()).filter((user) => user.role === "owner" && user.status === "active").length;
}

export async function listUsers(context: AdminContext): Promise<AdminUser[]> {
  return (await context.store.listUsers()).map(toPublicUser);
}

export async function createUser(context: AdminContext, input: AdminCreateUserRequest): Promise<AdminTemporaryPassword> {
  if (await context.store.findUserByEmail(input.email)) {
    throw new ApiFailure("CONFLICT", "An admin with that email already exists");
  }
  const temporaryPassword = generateTemporaryPassword();
  const user = await context.store.createUser({
    email: input.email,
    name: input.name,
    role: input.role,
    passwordHash: await hashPassword(temporaryPassword),
    mustChangePassword: true,
  });
  await audit(context, "user.created", { type: "admin_user", id: user.id }, { email: user.email, role: user.role });
  return { user: toPublicUser(user), temporaryPassword };
}

/**
 * Changes another admin's role or status. Owners cannot change themselves
 * (so nobody locks themselves out by accident) and the last active owner
 * can never be demoted or disabled.
 */
export async function updateUser(context: AdminContext, input: AdminUpdateUserRequest): Promise<AdminUser> {
  if (input.id === context.user.id) {
    throw new ApiFailure("FORBIDDEN", "You cannot change your own role or status. Ask another owner.");
  }
  const target = await context.store.findUserById(input.id);
  if (!target) throw new ApiFailure("NOT_FOUND", "No admin with that id");

  const losesOwner = target.role === "owner" && target.status === "active" && ((input.role && input.role !== "owner") || input.status === "disabled");
  if (losesOwner && (await activeOwnerCount(context)) <= 1) {
    throw new ApiFailure("CONFLICT", "This is the last active owner. Promote someone else first.");
  }

  const updated = await context.store.updateUser(target.id, {
    ...(input.role ? { role: input.role } : {}),
    ...(input.status ? { status: input.status } : {}),
  });
  if (!updated) throw new ApiFailure("NOT_FOUND", "No admin with that id");

  if (input.role && input.role !== target.role) {
    await audit(context, "user.role_changed", { type: "admin_user", id: target.id }, { email: target.email, from: target.role, to: input.role });
  }
  if (input.status && input.status !== target.status) {
    if (input.status === "disabled") await context.store.deleteUserSessions(target.id);
    await audit(context, input.status === "disabled" ? "user.disabled" : "user.enabled", { type: "admin_user", id: target.id }, { email: target.email });
  }
  return toPublicUser(updated);
}

/** Issues a new temporary password and signs the user out everywhere. */
export async function resetPassword(context: AdminContext, id: string): Promise<AdminTemporaryPassword> {
  if (id === context.user.id) {
    throw new ApiFailure("FORBIDDEN", "Change your own password from your account page");
  }
  const target = await context.store.findUserById(id);
  if (!target) throw new ApiFailure("NOT_FOUND", "No admin with that id");
  const temporaryPassword = generateTemporaryPassword();
  const updated = await context.store.updateUser(id, {
    passwordHash: await hashPassword(temporaryPassword),
    mustChangePassword: true,
    failedAttempts: 0,
    lockedUntil: null,
  });
  await context.store.deleteUserSessions(id);
  await audit(context, "user.password_reset", { type: "admin_user", id }, { email: target.email });
  return { user: toPublicUser(updated ?? target), temporaryPassword };
}
