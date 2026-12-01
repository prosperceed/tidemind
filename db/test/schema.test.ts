import { readFileSync } from "node:fs";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "../src/schema";

const migration = readFileSync(new URL("../migrations/0000_initial.sql", import.meta.url), "utf8");
const rollback = readFileSync(new URL("../migrations/down/0000_initial.down.sql", import.meta.url), "utf8");

const tables = Object.values(schema as Record<string, unknown>)
  .filter((value): value is PgTable => value instanceof PgTable)
  .map((table) => getTableConfig(table).name);

describe("database schema", () => {
  it("defines the planned tables", () => {
    expect(tables.sort()).toEqual(
      [
        "agent_configs",
        "ai_cache",
        "ai_requests",
        "alerts",
        "assets",
        "depth_snapshots",
        "pools",
        "quote_snapshots",
        "saved_routes",
        "simulation_results",
        "simulations",
        "venues",
        "wallet_profiles",
      ].sort(),
    );
  });

  it("has a committed migration and a rollback for every table", () => {
    for (const table of tables) {
      expect(migration).toContain(`CREATE TABLE "${table}"`);
      expect(rollback).toContain(`DROP TABLE IF EXISTS "${table}"`);
    }
  });

  it("has no column that could hold a secret", () => {
    expect(migration).not.toMatch(/secret|private_key|seed_phrase|mnemonic/i);
  });

  it("keeps agent configs simulation-only and public keys well formed", () => {
    expect(migration).toContain(`CHECK ("agent_configs"."mode" = 'simulation')`);
    expect(migration).toContain("wallet_profiles_public_key_format");
  });
});
