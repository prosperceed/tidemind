import { readdirSync, readFileSync } from "node:fs";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "../src/schema";

const readAll = (dir: string, suffix: string) => {
  const url = new URL(dir, import.meta.url);
  return readdirSync(url)
    .filter((file) => file.endsWith(suffix))
    .sort()
    .map((file) => readFileSync(new URL(file, url), "utf8"))
    .join("\n");
};
const migrationFiles = readdirSync(new URL("../migrations/", import.meta.url)).filter((file) => file.endsWith(".sql"));
const rollbackFiles = readdirSync(new URL("../migrations/down/", import.meta.url)).filter((file) => file.endsWith(".down.sql"));
const migration = readAll("../migrations/", ".sql");
const rollback = readAll("../migrations/down/", ".down.sql");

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
        "admin_sessions",
        "admin_users",
        "alerts",
        "app_settings",
        "audit_log",
        "assets",
        "depth_snapshots",
        "pools",
        "quote_snapshots",
        "saved_routes",
        "simulation_results",
        "simulations",
        "swap_preparations",
        "venue_overrides",
        "venues",
        "wallet_challenges",
        "wallet_profiles",
        "wallet_sessions",
      ].sort(),
    );
  });

  it("has a rollback file for every migration", () => {
    expect(rollbackFiles.map((file) => file.replace(".down.sql", ".sql")).sort()).toEqual([...migrationFiles].sort());
  });

  it("has a committed migration and a rollback for every table", () => {
    for (const table of tables) {
      expect(migration).toContain(`CREATE TABLE "${table}"`);
      expect(rollback).toContain(`DROP TABLE IF EXISTS "${table}"`);
    }
  });

  it("has no column that could hold a secret", () => {
    expect(migration).not.toMatch(/secret|private_key|seed_phrase|mnemonic|"password"\s/i);
    expect(migration).toContain("admin_users_password_is_hash");
  });

  it("keeps agent configs simulation-only and public keys well formed", () => {
    expect(migration).toContain(`CHECK ("agent_configs"."mode" = 'simulation')`);
    expect(migration).toContain("wallet_profiles_public_key_format");
  });
});
