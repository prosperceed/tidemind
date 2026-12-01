import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { describeError } from "../src/errors";
import { loadRootEnv } from "../src/load-env";

function envFile(contents: string): string {
  const path = join(mkdtempSync(join(tmpdir(), "tidemind-env-")), ".env");
  writeFileSync(path, contents);
  return path;
}

describe("loadRootEnv", () => {
  it("loads DATABASE_URL from a .env file, including quoted values", () => {
    const target: NodeJS.ProcessEnv = {};
    const path = envFile('# comment\nDATABASE_URL="postgresql://u:p@db.example.com/neondb?sslmode=require"\nEMPTY=\n');
    expect(loadRootEnv(path, target)).toContain("DATABASE_URL");
    expect(target.DATABASE_URL).toBe("postgresql://u:p@db.example.com/neondb?sslmode=require");
  });

  it("never overrides a variable that is already set", () => {
    const target: NodeJS.ProcessEnv = { DATABASE_URL: "postgresql://from-shell/db" };
    loadRootEnv(envFile("DATABASE_URL=postgresql://from-file/db\n"), target);
    expect(target.DATABASE_URL).toBe("postgresql://from-shell/db");
  });

  it("fills a variable that is set but empty", () => {
    const target: NodeJS.ProcessEnv = { DATABASE_URL: "" };
    loadRootEnv(envFile("DATABASE_URL=postgresql://from-file/db\n"), target);
    expect(target.DATABASE_URL).toBe("postgresql://from-file/db");
  });

  it("does nothing when the file is missing", () => {
    const target: NodeJS.ProcessEnv = {};
    expect(loadRootEnv(join(tmpdir(), "does-not-exist", ".env"), target)).toEqual([]);
    expect(target).toEqual({});
  });
});

describe("describeError", () => {
  it("includes nested causes and codes", () => {
    const root = Object.assign(new Error("connect ETIMEDOUT"), { code: "ETIMEDOUT" });
    const error = new Error("Failed query", { cause: new Error("fetch failed", { cause: root }) });
    expect(describeError(error)).toBe("Failed query\ncaused by: fetch failed\ncaused by: connect ETIMEDOUT [ETIMEDOUT]");
  });

  it("redacts connection strings", () => {
    const error = new Error("bad url postgresql://user:secret@host/db?sslmode=require here");
    expect(describeError(error)).toBe("bad url <DATABASE_URL> here");
    expect(describeError(error)).not.toContain("secret");
  });
});
