import { describe, expect, it } from "vitest";
import { MemoryAiCache, MockProvider, createInsightWriter, createMockProvider, insightTextMockResponder, prompts, type LlmErrorKind } from "../src";
import { loadInsightCases } from "../evals/insight-cases";
import { checkInsightText } from "../evals/insight-checks";

const [firstCase] = loadInsightCases();
if (!firstCase) throw new Error("no insight eval cases");
const { input, template } = firstCase;

function writer(failures: LlmErrorKind[] = []) {
  const provider = new MockProvider({ responders: { insight_text: insightTextMockResponder }, failures });
  return { provider, agent: createInsightWriter({ provider, cache: new MemoryAiCache() }) };
}

describe("insight writer", () => {
  it("writes model text with provenance", async () => {
    const result = await writer().agent.write(input, template);
    expect(result).toMatchObject({ origin: "model", provider: "mock", promptVersion: prompts.insightWriter.version, fallbackReason: null });
    expect(result.title).toContain(input.pair);
  });

  it("serves repeats from cache", async () => {
    const { agent, provider } = writer();
    await agent.write(input, template);
    expect((await agent.write(input, template)).origin).toBe("cache");
    expect(provider.calls).toBe(1);
  });

  it("returns the template untouched when model calls are paused", async () => {
    const { agent, provider } = writer();
    const result = await agent.write(input, template, { modelCallsEnabled: false });
    expect(result).toMatchObject({ ...template, origin: "fallback", fallbackReason: "disabled" });
    expect(provider.calls).toBe(0);
  });

  it("retries invalid output once, then falls back", async () => {
    const recovered = writer(["invalid-output"]);
    expect((await recovered.agent.write(input, template)).origin).toBe("model");
    const failed = writer(["invalid-output", "invalid-output"]);
    expect(await failed.agent.write(input, template)).toMatchObject({ ...template, fallbackReason: "invalid-output" });
  });

  it("falls back on rate limits without retrying", async () => {
    const { agent, provider } = writer(["rate-limited"]);
    expect((await agent.write(input, template)).fallbackReason).toBe("rate-limited");
    expect(provider.calls).toBe(1);
  });

  it("falls back when no provider is configured", async () => {
    const agent = createInsightWriter({ provider: null, cache: new MemoryAiCache() });
    expect((await agent.write(input, template)).fallbackReason).toBe("no-provider");
  });
});

describe("insight-writer evals (mock provider)", () => {
  const agent = createInsightWriter({ provider: createMockProvider(), cache: new MemoryAiCache() });

  it.each(loadInsightCases().map((testCase) => [testCase.name, testCase] as const))("%s passes every check", async (_name, testCase) => {
    const result = await agent.write(testCase.input, testCase.template);
    expect(checkInsightText({ title: result.title, body: result.body }, testCase.input).filter((check) => !check.passed)).toEqual([]);
  });

  it.each(loadInsightCases().map((testCase) => [testCase.name, testCase] as const))("%s template also passes, so fallbacks are safe", (_name, testCase) => {
    expect(checkInsightText(testCase.template, testCase.input).filter((check) => !check.passed)).toEqual([]);
  });

  it("catches a manipulation claim", () => {
    const testCase = loadInsightCases().find((candidate) => candidate.input.kind === "manipulation-risk");
    if (!testCase) throw new Error("no manipulation case");
    const claim = { title: "USDC/EURC was manipulated on one venue", body: "USDC/EURC was manipulated: prices differ by 94.2 bps between venues, which proves foul play here." };
    expect(checkInsightText(claim, testCase.input).map((check) => check.name)).toContain("no-manipulation-claim");
    expect(checkInsightText(claim, testCase.input).find((check) => check.name === "no-manipulation-claim")?.passed).toBe(false);
  });
});
