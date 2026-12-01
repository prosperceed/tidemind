import {
  RouteExplainerInputSchema,
  RouteExplanationSchema,
  type AiFallbackReason,
  type ExplainRouteRequest,
  type ExplainRouteResponse,
  type RouteExplanation,
} from "@tidemind/schemas";
import { prompts } from "../../prompts";
import { cacheKey, type AiCache } from "../cache";
import { isLlmError, type LlmErrorKind } from "../errors";
import type { CompletionRequest, LlmProvider } from "../types";
import { describeInputs, toExplainerInput } from "./route-explainer-input";
import { buildRouteExplanationTemplate } from "./route-explainer-template";

const prompt = prompts.routeExplainer;
export const ROUTE_EXPLANATION_SCHEMA_NAME = "route_explanation";
const CACHE_TTL_SECONDS = 15 * 60;
const MAX_ATTEMPTS = 2;

export type RouteExplainerDeps = {
  /** Null when no provider is configured. The agent then serves the template. */
  provider: LlmProvider | null;
  cache: AiCache;
  now?: () => Date;
  timeoutMs?: number;
};

type CachedExplanation = { explanation: RouteExplanation; provider: string; model: string };

function fallbackReason(kind: LlmErrorKind | null): AiFallbackReason {
  switch (kind) {
    case "rate-limited":
      return "rate-limited";
    case "timeout":
      return "timeout";
    case "invalid-output":
      return "invalid-output";
    default:
      return "provider-error";
  }
}

export function createRouteExplainer(deps: RouteExplainerDeps) {
  const now = deps.now ?? (() => new Date());

  async function explain(
    request: ExplainRouteRequest,
    signal?: AbortSignal,
    options: { modelCallsEnabled?: boolean } = {},
  ): Promise<ExplainRouteResponse> {
    const input = toExplainerInput(request.quote, request.selectedRouteId);
    const inputsUsed = describeInputs(input);

    const fallback = (reason: AiFallbackReason): ExplainRouteResponse => ({
      explanation: buildRouteExplanationTemplate(input),
      inputsUsed,
      provenance: {
        origin: "fallback",
        provider: "template",
        model: null,
        promptVersion: prompt.version,
        fallbackReason: reason,
        generatedAt: now().toISOString(),
      },
    });

    if (options.modelCallsEnabled === false) return fallback("disabled");
    if (!deps.provider) return fallback("no-provider");

    const key = await cacheKey(prompt.id, prompt.version, input);
    const cached = await deps.cache.get<CachedExplanation>(key);
    if (cached) {
      return {
        explanation: cached.explanation,
        inputsUsed,
        provenance: {
          origin: "cache",
          provider: cached.provider,
          model: cached.model,
          promptVersion: prompt.version,
          fallbackReason: null,
          generatedAt: now().toISOString(),
        },
      };
    }

    const completion: CompletionRequest<RouteExplanation> = {
      schemaName: ROUTE_EXPLANATION_SCHEMA_NAME,
      schema: RouteExplanationSchema,
      tier: "fast",
      temperature: 0.2,
      timeoutMs: deps.timeoutMs,
      signal,
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.buildUser(input) },
      ],
    };

    let lastKind: LlmErrorKind | null = null;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        const result = await deps.provider.complete(completion);
        await deps.cache.set<CachedExplanation>(
          key,
          { explanation: result.data, provider: result.provider, model: result.model },
          CACHE_TTL_SECONDS,
        );
        return {
          explanation: result.data,
          inputsUsed,
          provenance: {
            origin: "model",
            provider: result.provider,
            model: result.model,
            promptVersion: prompt.version,
            fallbackReason: null,
            generatedAt: now().toISOString(),
          },
        };
      } catch (error) {
        lastKind = isLlmError(error) ? error.kind : null;
        if (lastKind === "aborted") throw error;
        if (lastKind !== "invalid-output") break;
      }
    }

    return fallback(fallbackReason(lastKind));
  }

  return { explain };
}

export type RouteExplainer = ReturnType<typeof createRouteExplainer>;

/** Deterministic mock output: the template, built from the input embedded in the prompt. */
export function routeExplanationMockResponder(request: CompletionRequest<unknown>): RouteExplanation {
  const user = request.messages.find((message) => message.role === "user");
  const input = RouteExplainerInputSchema.parse(prompt.parseUser(user?.content ?? ""));
  return buildRouteExplanationTemplate(input);
}
