import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { allowSlowConnections } from "./network";
import * as schema from "./schema";

export function createDb(url: string) {
  allowSlowConnections();
  return drizzle({ client: neon(url), schema });
}

export type Database = ReturnType<typeof createDb>;
