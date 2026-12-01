import { migrate } from "drizzle-orm/neon-http/migrator";
import { createDb } from "./client";
import { getDatabaseUrl } from "./env";
import { describeError } from "./errors";

/** Applies every pending migration in db/migrations, in order. Safe to re-run. */
async function main() {
  const db = createDb(getDatabaseUrl());
  await migrate(db, { migrationsFolder: new URL("../migrations", import.meta.url).pathname });
  console.info("Migrations applied");
}

main().catch((error: unknown) => {
  console.error(describeError(error));
  process.exit(1);
});
