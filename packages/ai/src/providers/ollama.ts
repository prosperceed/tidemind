import { z } from "zod";
import { LlmError, errorKindFromStatus } from "../errors";
import type { CompletionRequest, CompletionResult, LlmProvider, ModelTier } from "../types";
import {
  DEFAULT_TIMEOUT_MS,
  abortError,
  parseStructuredOutput,
  timedSignal,
  toStrictJsonSchema,
} from "./shared";

export type OllamaProviderConfig = {
  baseUrl: string;
  models: Record<ModelTier, string>;
  fetch?: typeof fetch;
};

const OllamaChatSchema = z.object({
  model: z.string(),
  message: z.object({ content: z.string() }),
  prompt_eval_count: z.number().optional(),
  eval_count: z.number().optional(),
});

/**
 * Local models through Ollama's native chat API, passing the JSON schema in
 * `format` for structured output. Lets contributors run real models offline.
 */
export class OllamaProvider implements LlmProvider {
  readonly id = "ollama";
  private readonly config: OllamaProviderConfig;

  constructor(config: OllamaProviderConfig) {
    this.config = config;
  }

  async complete<T>(request: CompletionRequest<T>): Promise<CompletionResult<T>> {
    const doFetch = this.config.fetch ?? fetch;
    const timed = timedSignal(request.timeoutMs ?? DEFAULT_TIMEOUT_MS * 4, request.signal);
    const started = performance.now();

    let response: Response;
    try {
      response = await doFetch(`${this.config.baseUrl.replace(/\/$/, "")}/api/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: this.config.models[request.tier],
          messages: request.messages,
          stream: false,
          format: toStrictJsonSchema(request.schema),
          options: {
            temperature: request.temperature ?? 0.2,
            num_predict: request.maxTokens ?? 700,
          },
        }),
        signal: timed.signal,
      });
    } catch (cause) {
      if (timed.signal.aborted) throw abortError(this.id, timed, cause);
      throw new LlmError({ kind: "unavailable", provider: this.id, message: "Could not reach Ollama", cause });
    }

    if (!response.ok) {
      throw new LlmError({
        kind: errorKindFromStatus(response.status),
        provider: this.id,
        status: response.status,
        message: `Ollama returned HTTP ${response.status}`,
      });
    }

    const body = OllamaChatSchema.safeParse(await response.json().catch(() => null));
    if (!body.success) {
      throw new LlmError({ kind: "invalid-output", provider: this.id, message: "Unexpected Ollama response shape" });
    }

    const promptTokens = body.data.prompt_eval_count ?? 0;
    const completionTokens = body.data.eval_count ?? 0;
    return {
      data: parseStructuredOutput(this.id, body.data.message.content, request.schema),
      provider: this.id,
      model: body.data.model,
      latencyMs: Math.round(performance.now() - started),
      usage: { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens },
    };
  }
}
