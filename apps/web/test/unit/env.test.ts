import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getServerEnv, resetServerEnvForTests } from "@/server/env";

function parseDotenv(text: string): Record<string, string> {
  return Object.fromEntries(
    text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const index = line.indexOf("=");
        return [line.slice(0, index), line.slice(index + 1)];
      }),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvForTests();
});

describe("server env", () => {
  it("accepts .env.example unchanged, so a fresh clone runs keyless", () => {
    const example = parseDotenv(readFileSync(new URL("../../../../.env.example", import.meta.url), "utf8"));
    for (const [key, value] of Object.entries(example)) vi.stubEnv(key, value);
    resetServerEnvForTests();
    const env = getServerEnv();
    expect(env.GROQ_API_KEY).toBeUndefined();
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.STELLAR_MAINNET_RPC_URL).toBeUndefined();
    expect(env.TIDEMIND_DATA_SOURCE).toBe("live");
    expect(env.STELLAR_MAINNET_HORIZON_URL).toMatch(/^https:\/\//);
  });

  it("refuses live mode without a mainnet Horizon URL", () => {
    vi.stubEnv("TIDEMIND_DATA_SOURCE", "live");
    vi.stubEnv("STELLAR_MAINNET_HORIZON_URL", "");
    resetServerEnvForTests();
    expect(() => getServerEnv()).toThrow(/STELLAR_MAINNET_HORIZON_URL/);
  });

  it("lists every problem when the env is invalid", () => {
    vi.stubEnv("GROQ_API_KEY", "set-but-no-models");
    vi.stubEnv("GROQ_MODEL_FAST", "");
    vi.stubEnv("GROQ_MODEL_REASONING", "");
    vi.stubEnv("AI_RATE_LIMIT_PER_MINUTE", "0");
    resetServerEnvForTests();
    expect(() => getServerEnv()).toThrow(/GROQ_MODEL_FAST[\s\S]*AI_RATE_LIMIT_PER_MINUTE|AI_RATE_LIMIT_PER_MINUTE[\s\S]*GROQ_MODEL_FAST/);
  });
});
