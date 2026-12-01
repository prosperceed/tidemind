import type { z } from "zod";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

/** Which class of model a call needs. Providers map tiers to concrete model IDs from config. */
export type ModelTier = "fast" | "reasoning";

export type CompletionRequest<T> = {
  /** Stable name for the output shape, sent to providers that support named schemas. */
  schemaName: string;
  schema: z.ZodType<T>;
  messages: ChatMessage[];
  tier: ModelTier;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
};

export type Usage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export type CompletionResult<T> = {
  data: T;
  provider: string;
  model: string;
  usage: Usage;
  latencyMs: number;
};

export interface LlmProvider {
  /** Short stable id, for example "groq". Shown in the UI provenance label. */
  readonly id: string;
  complete<T>(request: CompletionRequest<T>): Promise<CompletionResult<T>>;
}
