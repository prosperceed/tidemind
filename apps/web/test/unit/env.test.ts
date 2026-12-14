import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { getMarketContext } from "@/server/data/registry";
import { getServerEnv, resetServerEnvForTests, swapsMisconfiguration } from "@/server/env";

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

  it("answers NOT_CONFIGURED naming the settings, never their values, instead of crashing", async () => {
    vi.stubEnv("AI_RATE_LIMIT_PER_MINUTE", "0");
    vi.stubEnv("GROQ_BASE_URL", "not a url with a secret-ish value");
    resetServerEnvForTests();
    const response = await health(new Request("http://localhost:3000/api/health"));
    expect(response.status).toBe(503);
    const body = (await response.json()) as { ok: boolean; error: { code: string; message: string } };
    expect(body.error.code).toBe("NOT_CONFIGURED");
    expect(body.error.message).toContain("AI_RATE_LIMIT_PER_MINUTE");
    expect(body.error.message).toContain("GROQ_BASE_URL");
    expect(body.error.message).not.toContain("secret-ish");
  });

  it("keeps the app up when only the swap settings do not fit", async () => {
    vi.stubEnv("TIDEMIND_DATA_SOURCE", "fixture");
    vi.stubEnv("SWAPS_ENABLED", "true");
    vi.stubEnv("SWAP_FEE_BPS", "10");
    vi.stubEnv("SWAP_FEE_TREASURY", "");
    resetServerEnvForTests();
    expect((await health(new Request("http://localhost:3000/api/health"))).status).toBe(200);
    expect(swapsMisconfiguration(getServerEnv())).toMatch(/TIDEMIND_DATA_SOURCE=live/);
    vi.stubEnv("TIDEMIND_DATA_SOURCE", "live");
    vi.stubEnv("STELLAR_MAINNET_HORIZON_URL", "https://horizon.example.org");
    expect(swapsMisconfiguration(getServerEnv())).toMatch(/SWAP_FEE_TREASURY/);
  });

  it("picks up an edited .env without a restart", () => {
    vi.stubEnv("TIDEMIND_DATA_SOURCE", "fixture");
    vi.stubEnv("STELLAR_MAINNET_HORIZON_URL", "https://horizon.example.org");
    expect(getMarketContext("mainnet").source).toBe("fixture");
    const before = getServerEnv();

    // next dev rewrites process.env when .env changes; no reset call here.
    vi.stubEnv("TIDEMIND_DATA_SOURCE", "live");
    expect(getServerEnv()).not.toBe(before);
    expect(getServerEnv().TIDEMIND_DATA_SOURCE).toBe("live");
    expect(getMarketContext("mainnet").source).toBe("live");
    expect(getMarketContext("testnet").source).toBe("fixture");
  });

  it("returns the same parsed env while nothing changed", () => {
    expect(getServerEnv()).toBe(getServerEnv());
  });
});
