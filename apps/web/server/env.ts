import "server-only";
import { z } from "zod";
import { AiConfigSchema } from "@tidemind/ai";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const ServerEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    TIDEMIND_DATA_SOURCE: z.enum(["fixture"]).default("fixture"),
    STELLAR_TESTNET_HORIZON_URL: z.preprocess(emptyToUndefined, z.url().default("https://horizon-testnet.stellar.org")),
    STELLAR_TESTNET_RPC_URL: z.preprocess(emptyToUndefined, z.url().default("https://soroban-testnet.stellar.org")),
    STELLAR_MAINNET_HORIZON_URL: z.preprocess(emptyToUndefined, z.url().optional()),
    STELLAR_MAINNET_RPC_URL: z.preprocess(emptyToUndefined, z.url().optional()),
    DATABASE_URL: z.preprocess(emptyToUndefined, z.url().optional()),
    AI_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(600).default(12),
  })
  .and(AiConfigSchema);

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

let cached: ServerEnv | null = null;

/** Parses and caches server env. Throws with every problem listed if invalid. */
export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const result = ServerEnvSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid server environment:\n${z.prettifyError(result.error)}`);
  }
  cached = result.data;
  return cached;
}

export function resetServerEnvForTests(): void {
  cached = null;
}
