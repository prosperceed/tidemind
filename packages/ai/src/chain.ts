import { LlmError } from "./errors";
import type { CompletionRequest, CompletionResult, LlmProvider } from "./types";

export type BackoffOptions = {
  baseDelayMs: number;
  maxDelayMs: number;
};

export type ProviderChainOptions = {
  backoff?: BackoffOptions;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
};

const DEFAULT_BACKOFF: BackoffOptions = { baseDelayMs: 250, maxDelayMs: 4_000 };

/** Full-jitter exponential backoff: a random delay in [0, min(max, base * 2^attempt)]. */
export function backoffDelay(attempt: number, options: BackoffOptions, random: () => number): number {
  const ceiling = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** attempt);
  return Math.round(random() * ceiling);
}

export type ChainAttempt = { provider: string; error: LlmError };

export class ProviderChainError extends LlmError {
  readonly attempts: ChainAttempt[];

  constructor(attempts: ChainAttempt[]) {
    const last = attempts.at(-1)?.error;
    super({
      kind: last?.kind ?? "unavailable",
      provider: "chain",
      message: `All providers failed: ${attempts.map((a) => `${a.provider} (${a.error.kind})`).join(", ")}`,
      cause: last,
    });
    this.attempts = attempts;
  }
}

/**
 * Tries providers in order. Any failure other than a caller abort moves on to
 * the next provider after a jittered backoff, so a 429 or timeout from Groq
 * falls through to the configured alternatives instead of blocking.
 */
export class ProviderChain implements LlmProvider {
  readonly id = "chain";
  private readonly providers: LlmProvider[];
  private readonly backoff: BackoffOptions;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly random: () => number;

  constructor(providers: LlmProvider[], options: ProviderChainOptions = {}) {
    if (providers.length === 0) throw new Error("ProviderChain needs at least one provider");
    this.providers = providers;
    this.backoff = options.backoff ?? DEFAULT_BACKOFF;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.random = options.random ?? Math.random;
  }

  get providerIds(): string[] {
    return this.providers.map((provider) => provider.id);
  }

  async complete<T>(request: CompletionRequest<T>): Promise<CompletionResult<T>> {
    const attempts: ChainAttempt[] = [];

    for (const [index, provider] of this.providers.entries()) {
      if (index > 0) {
        await this.sleep(backoffDelay(index - 1, this.backoff, this.random));
      }
      if (request.signal?.aborted) break;

      try {
        return await provider.complete(request);
      } catch (error) {
        const llmError =
          error instanceof LlmError
            ? error
            : new LlmError({ kind: "unavailable", provider: provider.id, message: String(error), cause: error });
        if (llmError.kind === "aborted") throw llmError;
        attempts.push({ provider: provider.id, error: llmError });
      }
    }

    throw new ProviderChainError(attempts);
  }
}
