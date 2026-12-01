import { describe, expect, it } from "vitest";
import { RouteExplanationSchema } from "@tidemind/schemas";
import { MockProvider, ProviderChain, ProviderChainError, backoffDelay, type LlmErrorKind } from "../src";
import { VALID_EXPLANATION } from "./helpers";

const request = {
  schemaName: "route_explanation",
  schema: RouteExplanationSchema,
  tier: "fast" as const,
  messages: [{ role: "user" as const, content: "explain" }],
};

function provider(id: string, failures: LlmErrorKind[] = []) {
  const mock = new MockProvider({ responders: { route_explanation: () => VALID_EXPLANATION }, failures });
  return Object.assign(mock, { id }) as MockProvider;
}

describe("backoffDelay", () => {
  it("grows exponentially and stays under the cap", () => {
    const options = { baseDelayMs: 100, maxDelayMs: 1_000 };
    expect(backoffDelay(0, options, () => 1)).toBe(100);
    expect(backoffDelay(2, options, () => 1)).toBe(400);
    expect(backoffDelay(10, options, () => 1)).toBe(1_000);
    expect(backoffDelay(3, options, () => 0)).toBe(0);
  });
});

describe("ProviderChain", () => {
  const noSleep = { sleep: async () => undefined };

  it("uses the first provider when it succeeds", async () => {
    const first = provider("groq");
    const second = provider("ollama");
    const chain = new ProviderChain([first, second], noSleep);
    await chain.complete(request);
    expect(first.calls).toBe(1);
    expect(second.calls).toBe(0);
  });

  it.each<LlmErrorKind>(["rate-limited", "timeout", "invalid-output", "unavailable"])("falls back on %s", async (kind) => {
    const sleeps: number[] = [];
    const chain = new ProviderChain([provider("groq", [kind]), provider("ollama")], {
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      random: () => 0.5,
    });
    const result = await chain.complete(request);
    expect(result.data.confidence).toBe("high");
    expect(sleeps).toHaveLength(1);
  });

  it("throws a chain error listing every attempt when all fail", async () => {
    const chain = new ProviderChain([provider("groq", ["rate-limited"]), provider("ollama", ["unavailable"])], noSleep);
    const error = await chain.complete(request).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ProviderChainError);
    expect((error as ProviderChainError).attempts.map((attempt) => attempt.provider)).toEqual(["groq", "ollama"]);
    expect((error as ProviderChainError).kind).toBe("unavailable");
  });

  it("stops immediately when the caller aborts", async () => {
    const second = provider("ollama");
    const chain = new ProviderChain([provider("groq", ["aborted"]), second], noSleep);
    await expect(chain.complete(request)).rejects.toMatchObject({ kind: "aborted" });
    expect(second.calls).toBe(0);
  });
});
