import { describe, expect, it } from "vitest";
import { MemoryAiCache, createMockProvider, createRouteExplainer } from "../src";
import { loadRouteExplainerCases } from "../evals/cases";
import { checkRouteExplanation } from "../evals/checks";

describe("route-explainer evals (mock provider)", () => {
  const agent = createRouteExplainer({ provider: createMockProvider(), cache: new MemoryAiCache() });

  it.each(loadRouteExplainerCases().map((testCase) => [testCase.name, testCase] as const))("%s passes every check", async (_name, testCase) => {
    const result = await agent.explain({ quote: testCase.quote, selectedRouteId: testCase.selectedRouteId });
    const failed = checkRouteExplanation(result.explanation, testCase.quote, testCase.selectedRouteId).filter((check) => !check.passed);
    expect(failed).toEqual([]);
  });

  it("catches an explanation that leaks an account id", () => {
    const testCase = loadRouteExplainerCases()[0];
    if (!testCase) throw new Error("no eval cases");
    const leaked = {
      summary: `Send to G${"A".repeat(55)} for the best USDC price on the SDEX today.`,
      reasons: [
        { title: "Best", detail: "Returns the most usdc." },
        { title: "Depth", detail: "SDEX depth is good." },
      ],
      risks: [],
      confidence: "high",
    };
    const failed = checkRouteExplanation(leaked, testCase.quote, testCase.selectedRouteId).filter((check) => !check.passed);
    expect(failed.map((check) => check.name)).toContain("no-account-ids");
  });
});
