import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { AdminCreateUserRequestSchema } from "@tidemind/schemas";
import { createDb } from "./client";
import { getDatabaseUrl } from "./env";
import { describeError } from "./errors";
import { generateTemporaryPassword, hashPassword } from "./password";
import { adminUsers, auditLog } from "./schema";

/**
 * Creates an admin account and prints a one-time temporary password. The
 * user must change it at first sign-in. Use it to create the first owner:
 *   pnpm admin:create --email you@example.com --name "Your Name"
 */
async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
      role: { type: "string", default: "owner" },
    },
  });
  const input = AdminCreateUserRequestSchema.safeParse({ email: values.email, name: values.name ?? values.email, role: values.role });
  if (!input.success) {
    throw new Error(`Usage: pnpm admin:create --email you@example.com --name "Your Name" [--role owner|operator|viewer]\n${input.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("\n")}`);
  }

  const db = createDb(getDatabaseUrl());
  const existing = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, input.data.email));
  if (existing.length > 0) throw new Error(`An admin with email ${input.data.email} already exists.`);

  const temporaryPassword = generateTemporaryPassword();
  const [user] = await db
    .insert(adminUsers)
    .values({ ...input.data, passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true })
    .returning({ id: adminUsers.id });
  await db.insert(auditLog).values({
    action: "user.created",
    targetType: "admin_user",
    targetId: user?.id ?? null,
    metadata: { email: input.data.email, role: input.data.role, via: "cli" },
  });

  console.info(`Created ${input.data.role} ${input.data.email}.`);
  console.info(`Temporary password (shown once): ${temporaryPassword}`);
  console.info("Sign in at /admin/login. You will be asked to choose a new password.");
}

main().catch((error: unknown) => {
  console.error(describeError(error));
  process.exit(1);
});
