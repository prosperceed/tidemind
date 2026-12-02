import { parseArgs } from "node:util";
import { parseAiConfig } from "../src/config";
import { createInsightWriter } from "../src/agents/insight-writer";
import { createRouteExplainer } from "../src/agents/route-explainer";
import { MemoryAiCache } from "../src/cache";
import { ProviderChain } from "../src/chain";
import { buildProviders, createMockProvider } from "../src/runtime";
import { loadRouteExplainerCases } from "./cases";
import { checkRouteExplanation } from "./checks";
import { loadInsightCases } from "./insight-cases";
import { checkInsightText } from "./insight-checks";

/**
 * Runs the eval suites for every agent (route-explainer, insight-writer).
 *   pnpm eval:ai                      mock provider, offline (CI default)
 *   pnpm eval:ai --provider groq      needs GROQ_API_KEY and model env vars
 *   pnpm eval:ai --provider ollama    needs OLLAMA_BASE_URL and model env vars
 */
async function main() {
  const { values } = parseArgs({ options: { provider: { type: "string", default: "mock" } } });
  const providerId = values.provider ?? "mock";
  const config = parseAiConfig({ ...process.env, AI_PROVIDER_ORDER: providerId === "mock" ? "groq" : providerId });

  const provider =
    providerId === "mock"
      ? createMockProvider()
      : (() => {
          const configured = buildProviders(config);
          if (configured.length === 0) throw new Error(`Provider "${providerId}" is not configured. See .env.example.`);
          return new ProviderChain(configured);
        })();

  const explainer = createRouteExplainer({ provider, cache: new MemoryAiCache(), timeoutMs: config.AI_TIMEOUT_MS });
  const writer = createInsightWriter({ provider, cache: new MemoryAiCache(), timeoutMs: config.AI_TIMEOUT_MS });
  let failures = 0;

  for (const testCase of loadRouteExplainerCases()) {
    const result = await explainer.explain({ quote: testCase.quote, selectedRouteId: testCase.selectedRouteId });
    const checks = checkRouteExplanation(result.explanation, testCase.quote, testCase.selectedRouteId);
    const usedFallback = providerId !== "mock" && result.provenance.origin === "fallback";
    const failed = checks.filter((check) => !check.passed);
    if (usedFallback) failed.push({ name: "model-answered", passed: false, detail: result.provenance.fallbackReason ?? "" });
    failures += failed.length;
    const status = failed.length === 0 ? "PASS" : "FAIL";
    console.info(`${status}  route/${testCase.name}  (${result.provenance.provider}, ${result.provenance.origin})`);
    for (const check of failed) console.info(`      - ${check.name}${check.detail ? `: ${check.detail}` : ""}`);
  }

  for (const testCase of loadInsightCases()) {
    const result = await writer.write(testCase.input, testCase.template);
    const failed = checkInsightText({ title: result.title, body: result.body }, testCase.input).filter((check) => !check.passed);
    if (providerId !== "mock" && result.origin === "fallback") failed.push({ name: "model-answered", passed: false, detail: result.fallbackReason ?? "" });
    failures += failed.length;
    console.info(`${failed.length === 0 ? "PASS" : "FAIL"}  insight/${testCase.name}  (${result.provider}, ${result.origin})`);
    for (const check of failed) console.info(`      - ${check.name}${check.detail ? `: ${check.detail}` : ""}`);
  }

  if (failures > 0) {
    console.error(`\n${failures} check(s) failed`);
    process.exit(1);
  }
  console.info("\nAll evals passed");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
