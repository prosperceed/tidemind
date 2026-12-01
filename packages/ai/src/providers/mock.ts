import { LlmError, type LlmErrorKind } from "../errors";
import type { CompletionRequest, CompletionResult, LlmProvider } from "../types";
import { parseStructuredOutput } from "./shared";

/** Builds a deterministic response for one schema from the request messages. */
export type MockResponder = (request: CompletionRequest<unknown>) => unknown;

export type MockProviderConfig = {
  responders: Record<string, MockResponder>;
  /** Scripted failures, consumed in order before normal responses. Used by tests. */
  failures?: LlmErrorKind[];
  latencyMs?: number;
};

/**
 * Deterministic, offline provider. Used when no hosted key is configured and
 * in every test. Output still goes through JSON and schema validation, so it
 * exercises the same path as a real provider.
 */
export class MockProvider implements LlmProvider {
  readonly id = "mock";
  private readonly responders: Record<string, MockResponder>;
  private readonly failures: LlmErrorKind[];
  private readonly latencyMs: number;
  calls = 0;

  constructor(config: MockProviderConfig) {
    this.responders = config.responders;
    this.failures = [...(config.failures ?? [])];
    this.latencyMs = config.latencyMs ?? 0;
  }

  async complete<T>(request: CompletionRequest<T>): Promise<CompletionResult<T>> {
    this.calls += 1;
    if (this.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
    }
    if (request.signal?.aborted) {
      throw new LlmError({ kind: "aborted", provider: this.id, message: "mock request was cancelled" });
    }

    const failure = this.failures.shift();
    if (failure === "invalid-output") {
      return this.result(parseStructuredOutput(this.id, '{"unexpected":true}', request.schema));
    }
    if (failure) {
      throw new LlmError({ kind: failure, provider: this.id, message: `mock scripted failure: ${failure}` });
    }

    const responder = this.responders[request.schemaName];
    if (!responder) {
      throw new LlmError({
        kind: "bad-request",
        provider: this.id,
        message: `No mock responder registered for schema "${request.schemaName}"`,
      });
    }
    const raw = JSON.stringify(responder(request as CompletionRequest<unknown>));
    return this.result(parseStructuredOutput(this.id, raw, request.schema));
  }

  private result<T>(data: T): CompletionResult<T> {
    return {
      data,
      provider: this.id,
      model: "mock-deterministic",
      latencyMs: this.latencyMs,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    };
  }
}
