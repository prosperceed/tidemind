import { describe, expect, it } from "vitest";
import {
  MemoryAiCache,
  MockProvider,
  createRouteExplainer,
  describeInputs,
  prompts,
  routeExplanationMockResponder,
  toExplainerInput,
  type LlmErrorKind,
} from "../src";
import { loadQuote } from "./helpers";

const quote = loadQuote("thin-local-currency");
const request = { quote, selectedRouteId: quote.bestRouteId ?? "" };

function explainer(failures: LlmErrorKind[] = []) {
  const provider = new MockProvider({ responders: { route_explanation: routeExplanationMockResponder }, failures });
  return { provider, agent: createRouteExplainer({ provider, cache: new MemoryAiCache() }) };
}

describe("toExplainerInput", () => {
  it("only carries public market data", () => {
    const input = toExplainerInput(quote, request.selectedRouteId);
    const serialized = JSON.stringify(input);
    expect(serialized).not.toMatch(/\b[GC][A-Z2-7]{55}\b/);
    expect(Object.keys(input).sort()).toEqual(["alternatives", "amountIn", "chosen", "midPrice", "pair"]);
  });

  it("describes the inputs shown in the UI", () => {
    const labels = describeInputs(toExplainerInput(quote, request.selectedRouteId)).map((entry) => entry.label);
    expect(labels).toContain("Price impact");
    expect(labels).toContain("Alternatives compared");
  });
});

describe("prompt", () => {
  it("round-trips the input through the user message", () => {
    const input = toExplainerInput(quote, request.selectedRouteId);
    expect(prompts.routeExplainer.parseUser(prompts.routeExplainer.buildUser(input))).toEqual(input);
  });
});

describe("route explainer agent", () => {
  it("returns model output with provenance", async () => {
    const { agent } = explainer();
    const result = await agent.explain(request);
    expect(result.provenance).toMatchObject({ origin: "model", provider: "mock", promptVersion: prompts.routeExplainer.version });
  });

  it("caches by input and prompt version", async () => {
    const { agent, provider } = explainer();
    await agent.explain(request);
    const second = await agent.explain(request);
    expect(second.provenance.origin).toBe("cache");
    expect(provider.calls).toBe(1);
  });

  it("retries invalid output once and then succeeds", async () => {
    const { agent, provider } = explainer(["invalid-output"]);
    const result = await agent.explain(request);
    expect(result.provenance.origin).toBe("model");
    expect(provider.calls).toBe(2);
  });

  it("falls back to the template after two invalid outputs", async () => {
    const { agent, provider } = explainer(["invalid-output", "invalid-output"]);
    const result = await agent.explain(request);
    expect(result.provenance).toMatchObject({ origin: "fallback", provider: "template", fallbackReason: "invalid-output" });
    expect(provider.calls).toBe(2);
  });

  it("falls back without retrying on rate limits", async () => {
    const { agent, provider } = explainer(["rate-limited"]);
    const result = await agent.explain(request);
    expect(result.provenance.fallbackReason).toBe("rate-limited");
    expect(provider.calls).toBe(1);
  });

  it("never calls the provider when an admin has paused model calls", async () => {
    const { agent, provider } = explainer();
    const result = await agent.explain(request, undefined, { modelCallsEnabled: false });
    expect(result.provenance).toMatchObject({ origin: "fallback", fallbackReason: "disabled" });
    expect(provider.calls).toBe(0);
  });

  it("serves the template when no provider is configured", async () => {
    const agent = createRouteExplainer({ provider: null, cache: new MemoryAiCache() });
    const result = await agent.explain(request);
    expect(result.provenance.fallbackReason).toBe("no-provider");
    expect(result.explanation.reasons.length).toBeGreaterThanOrEqual(2);
  });
});
