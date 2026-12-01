import { z } from "zod";
import { LlmError, errorKindFromStatus, parseRetryAfterMs } from "../errors";
import type { CompletionRequest, CompletionResult, LlmProvider, ModelTier } from "../types";
import {
  DEFAULT_TIMEOUT_MS,
  abortError,
  parseStructuredOutput,
  timedSignal,
  toStrictJsonSchema,
} from "./shared";

export const GROQ_DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";

export type GroqProviderConfig = {
  apiKey: string;
  models: Record<ModelTier, string>;
  baseUrl?: string;
  fetch?: typeof fetch;
};

const ChatCompletionSchema = z.object({
  model: z.string(),
  choices: z
    .array(
      z.object({
        message: z.object({ content: z.string().nullable() }),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number(),
      completion_tokens: z.number(),
      total_tokens: z.number(),
    })
    .optional(),
});

/**
 * Groq through its OpenAI-compatible endpoint, using strict JSON Schema output.
 * Model IDs always come from config, never from code.
 */
export class GroqProvider implements LlmProvider {
  readonly id = "groq";
  private readonly config: GroqProviderConfig;

  constructor(config: GroqProviderConfig) {
    if (!config.apiKey) throw new Error("GroqProvider requires an API key");
    this.config = config;
  }

  async complete<T>(request: CompletionRequest<T>): Promise<CompletionResult<T>> {
    const model = this.config.models[request.tier];
    const baseUrl = this.config.baseUrl ?? GROQ_DEFAULT_BASE_URL;
    const doFetch = this.config.fetch ?? fetch;
    const timed = timedSignal(request.timeoutMs ?? DEFAULT_TIMEOUT_MS, request.signal);
    const started = performance.now();

    let response: Response;
    try {
      response = await doFetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.config.apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: request.messages,
          temperature: request.temperature ?? 0.2,
          max_completion_tokens: request.maxTokens ?? 700,
          response_format: {
            type: "json_schema",
            json_schema: {
              name: request.schemaName,
              strict: true,
              schema: toStrictJsonSchema(request.schema),
            },
          },
        }),
        signal: timed.signal,
      });
    } catch (cause) {
      if (timed.signal.aborted) throw abortError(this.id, timed, cause);
      throw new LlmError({ kind: "unavailable", provider: this.id, message: "Could not reach Groq", cause });
    }

    if (!response.ok) {
      throw new LlmError({
        kind: errorKindFromStatus(response.status),
        provider: this.id,
        status: response.status,
        retryAfterMs: parseRetryAfterMs(response.headers.get("retry-after")),
        message: `Groq returned HTTP ${response.status}`,
      });
    }

    const body = ChatCompletionSchema.safeParse(await response.json().catch(() => null));
    if (!body.success) {
      throw new LlmError({ kind: "invalid-output", provider: this.id, message: "Unexpected Groq response shape" });
    }

    const content = body.data.choices[0]?.message.content ?? "";
    const data = parseStructuredOutput(this.id, content, request.schema);
    const usage = body.data.usage;

    return {
      data,
      provider: this.id,
      model: body.data.model,
      latencyMs: Math.round(performance.now() - started),
      usage: {
        promptTokens: usage?.prompt_tokens ?? 0,
        completionTokens: usage?.completion_tokens ?? 0,
        totalTokens: usage?.total_tokens ?? 0,
      },
    };
  }
}
