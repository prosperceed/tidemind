import {
  InsightTextSchema,
  InsightWriterInputSchema,
  type AiFallbackReason,
  type AiOrigin,
  type InsightText,
  type InsightWriterInput,
} from "@tidemind/schemas";
import { prompts } from "../../prompts";
import { cacheKey, type AiCache } from "../cache";
import { isLlmError, type LlmErrorKind } from "../errors";
import type { CompletionRequest, LlmProvider } from "../types";

const prompt = prompts.insightWriter;
export const INSIGHT_TEXT_SCHEMA_NAME = "insight_text";
const CACHE_TTL_SECONDS = 30 * 60;
const MAX_ATTEMPTS = 2;

export type InsightWriterResult = InsightText & {
  origin: AiOrigin;
  provider: string;
  model: string | null;
  promptVersion: string;
  fallbackReason: AiFallbackReason | null;
};

type Cached = { text: InsightText; provider: string; model: string };

function reasonFor(kind: LlmErrorKind | null): AiFallbackReason {
  if (kind === "rate-limited" || kind === "timeout" || kind === "invalid-output") return kind;
  return "provider-error";
}

/**
 * Turns one detector finding into a short alert. The caller passes the
 * deterministic template text, which is returned whenever a model is not
 * available, paused, rate limited or produces invalid output twice.
 */
export function createInsightWriter(deps: { provider: LlmProvider | null; cache: AiCache; timeoutMs?: number }) {
  async function write(
    input: InsightWriterInput,
    template: InsightText,
    options: { modelCallsEnabled?: boolean; signal?: AbortSignal } = {},
  ): Promise<InsightWriterResult> {
    const fallback = (reason: AiFallbackReason): InsightWriterResult => ({
      ...template,
      origin: "fallback",
      provider: "template",
      model: null,
      promptVersion: prompt.version,
      fallbackReason: reason,
    });

    if (options.modelCallsEnabled === false) return fallback("disabled");
    if (!deps.provider) return fallback("no-provider");

    const safeInput = InsightWriterInputSchema.parse(input);
    const key = await cacheKey(prompt.id, prompt.version, safeInput);
    const cached = await deps.cache.get<Cached>(key);
    if (cached) {
      return { ...cached.text, origin: "cache", provider: cached.provider, model: cached.model, promptVersion: prompt.version, fallbackReason: null };
    }

    const request: CompletionRequest<InsightText> = {
      schemaName: INSIGHT_TEXT_SCHEMA_NAME,
      schema: InsightTextSchema,
      tier: "fast",
      temperature: 0.3,
      maxTokens: 400,
      timeoutMs: deps.timeoutMs,
      signal: options.signal,
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.buildUser(safeInput) },
      ],
    };

    let lastKind: LlmErrorKind | null = null;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        const result = await deps.provider.complete(request);
        await deps.cache.set<Cached>(key, { text: result.data, provider: result.provider, model: result.model }, CACHE_TTL_SECONDS);
        return { ...result.data, origin: "model", provider: result.provider, model: result.model, promptVersion: prompt.version, fallbackReason: null };
      } catch (error) {
        lastKind = isLlmError(error) ? error.kind : null;
        if (lastKind === "aborted") throw error;
        if (lastKind !== "invalid-output") break;
      }
    }
    return fallback(reasonFor(lastKind));
  }

  return { write };
}

export type InsightWriter = ReturnType<typeof createInsightWriter>;

const KIND_LABEL: Record<InsightWriterInput["kind"], string> = {
  "liquidity-gap": "liquidity gap",
  anomaly: "market anomaly",
  "manipulation-risk": "pattern worth checking",
  "depth-forecast": "falling depth",
};

/** Deterministic mock output, built only from the finding in the prompt. */
export function insightTextMockResponder(request: CompletionRequest<unknown>): InsightText {
  const user = request.messages.find((message) => message.role === "user");
  const input = InsightWriterInputSchema.parse(prompt.parseUser(user?.content ?? ""));
  const facts = input.signals.map((signal) => `${signal.label.toLowerCase()} is ${signal.value}`).join(", ");
  const venues = input.venues.length ? ` across ${input.venues.join(", ")}` : "";
  return {
    title: `${input.pair}: ${KIND_LABEL[input.kind]} (${input.severity} severity)`.slice(0, 120),
    body: `Tidemind's detector found a ${KIND_LABEL[input.kind]} on ${input.pair}${venues}: ${facts}. Deeper quotes on this pair would reduce costs for everyone trading it.`.slice(0, 520),
  };
}
