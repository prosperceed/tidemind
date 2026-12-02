import { createInsightWriter, INSIGHT_TEXT_SCHEMA_NAME, insightTextMockResponder } from "./agents/insight-writer";
import { createRouteExplainer, ROUTE_EXPLANATION_SCHEMA_NAME, routeExplanationMockResponder } from "./agents/route-explainer";
import { MemoryAiCache, type AiCache } from "./cache";
import { ProviderChain } from "./chain";
import type { AiConfig } from "./config";
import { GroqProvider } from "./providers/groq";
import { MockProvider } from "./providers/mock";
import { OllamaProvider } from "./providers/ollama";
import type { LlmProvider } from "./types";

export function createMockProvider(): MockProvider {
  return new MockProvider({
    responders: {
      [ROUTE_EXPLANATION_SCHEMA_NAME]: routeExplanationMockResponder,
      [INSIGHT_TEXT_SCHEMA_NAME]: insightTextMockResponder,
    },
  });
}

/** Builds the configured providers in AI_PROVIDER_ORDER, skipping any without config. */
export function buildProviders(config: AiConfig, fetchImpl?: typeof fetch): LlmProvider[] {
  const providers: LlmProvider[] = [];
  for (const id of config.AI_PROVIDER_ORDER) {
    if (id === "groq" && config.GROQ_API_KEY && config.GROQ_MODEL_FAST && config.GROQ_MODEL_REASONING) {
      providers.push(
        new GroqProvider({
          apiKey: config.GROQ_API_KEY,
          baseUrl: config.GROQ_BASE_URL,
          models: { fast: config.GROQ_MODEL_FAST, reasoning: config.GROQ_MODEL_REASONING },
          fetch: fetchImpl,
        }),
      );
    }
    if (id === "ollama" && config.OLLAMA_BASE_URL && config.OLLAMA_MODEL_FAST && config.OLLAMA_MODEL_REASONING) {
      providers.push(
        new OllamaProvider({
          baseUrl: config.OLLAMA_BASE_URL,
          models: { fast: config.OLLAMA_MODEL_FAST, reasoning: config.OLLAMA_MODEL_REASONING },
          fetch: fetchImpl,
        }),
      );
    }
  }
  return providers;
}

export type AiRuntime = {
  providerIds: string[];
  cache: AiCache;
  routeExplainer: ReturnType<typeof createRouteExplainer>;
  insightWriter: ReturnType<typeof createInsightWriter>;
};

/**
 * Wires providers, cache and agents. With no hosted or local provider
 * configured it falls back to the deterministic mock provider, so the whole
 * app runs without any key.
 */
export function createAiRuntime(config: AiConfig, options: { cache?: AiCache; fetch?: typeof fetch } = {}): AiRuntime {
  const configured = buildProviders(config, options.fetch);
  const providers = configured.length > 0 ? configured : [createMockProvider()];
  const chain = new ProviderChain(providers);
  const cache = options.cache ?? new MemoryAiCache();

  return {
    providerIds: chain.providerIds,
    cache,
    routeExplainer: createRouteExplainer({ provider: chain, cache, timeoutMs: config.AI_TIMEOUT_MS }),
    insightWriter: createInsightWriter({ provider: chain, cache, timeoutMs: config.AI_TIMEOUT_MS }),
  };
}
