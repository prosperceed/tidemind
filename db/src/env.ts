import { z } from "zod";

const DbEnvSchema = z.object({
  DATABASE_URL: z.url({ message: "DATABASE_URL must be a Postgres connection string. Copy it from the Neon console into .env." }),
});

export function getDatabaseUrl(): string {
  const parsed = DbEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`${z.prettifyError(parsed.error)}\nThe app itself runs without a database in Phase 1; only db:* scripts need it.`);
  }
  return parsed.data.DATABASE_URL;
}
