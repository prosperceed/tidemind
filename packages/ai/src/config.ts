import { z } from "zod";

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const ProviderIdSchema = z.enum(["groq", "ollama"]);
export type ConfigurableProviderId = z.infer<typeof ProviderIdSchema>;

/**
 * AI settings read from the server environment. Model IDs are never defaulted
 * in code: if a provider is enabled, its models must be set explicitly.
 */
export const AiConfigSchema = z
  .object({
    GROQ_API_KEY: optionalString,
    GROQ_BASE_URL: z.url().optional().or(z.literal("").transform(() => undefined)),
    GROQ_MODEL_FAST: optionalString,
    GROQ_MODEL_REASONING: optionalString,
    OLLAMA_BASE_URL: z.url().optional().or(z.literal("").transform(() => undefined)),
    OLLAMA_MODEL_FAST: optionalString,
    OLLAMA_MODEL_REASONING: optionalString,
    AI_PROVIDER_ORDER: z
      .string()
      .default("groq,ollama")
      .transform((value) => value.split(",").map((part) => part.trim()).filter(Boolean))
      .pipe(z.array(ProviderIdSchema)),
    AI_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(15_000),
  })
  .superRefine((config, ctx) => {
    if (config.GROQ_API_KEY) {
      for (const key of ["GROQ_MODEL_FAST", "GROQ_MODEL_REASONING"] as const) {
        if (!config[key]) {
          ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when GROQ_API_KEY is set` });
        }
      }
    }
    if (config.OLLAMA_BASE_URL) {
      for (const key of ["OLLAMA_MODEL_FAST", "OLLAMA_MODEL_REASONING"] as const) {
        if (!config[key]) {
          ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when OLLAMA_BASE_URL is set` });
        }
      }
    }
  });

export type AiConfig = z.infer<typeof AiConfigSchema>;

export function parseAiConfig(env: Record<string, string | undefined>): AiConfig {
  return AiConfigSchema.parse(env);
}
