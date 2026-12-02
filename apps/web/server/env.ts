import "server-only";
import { z } from "zod";
import { AiConfigSchema } from "@tidemind/ai";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const ServerEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    /** "live" reads Stellar mainnet through STELLAR_MAINNET_HORIZON_URL; "fixture" runs fully offline. */
    TIDEMIND_DATA_SOURCE: z.enum(["fixture", "live"]).default("fixture"),
    STELLAR_TESTNET_HORIZON_URL: z.preprocess(emptyToUndefined, z.url().default("https://horizon-testnet.stellar.org")),
    STELLAR_TESTNET_RPC_URL: z.preprocess(emptyToUndefined, z.url().default("https://soroban-testnet.stellar.org")),
    STELLAR_MAINNET_HORIZON_URL: z.preprocess(emptyToUndefined, z.url().optional()),
    STELLAR_MAINNET_RPC_URL: z.preprocess(emptyToUndefined, z.url().optional()),
    DATABASE_URL: z.preprocess(emptyToUndefined, z.url().optional()),
    AI_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(600).default(12),
    /** Where admin accounts live. Defaults to Postgres when DATABASE_URL is set; "memory" is for local development only. */
    ADMIN_STORE: z.preprocess(emptyToUndefined, z.enum(["postgres", "memory"]).optional()),
    ADMIN_DEV_EMAIL: z.preprocess(emptyToUndefined, z.email().default("dev@tidemind.local")),
  })
  .and(AiConfigSchema)
  .superRefine((env, ctx) => {
    if (env.ADMIN_STORE === "memory" && env.NODE_ENV === "production") {
      ctx.addIssue({ code: "custom", path: ["ADMIN_STORE"], message: "ADMIN_STORE=memory is for local development and is refused in production" });
    }
    if (env.TIDEMIND_DATA_SOURCE === "live" && !env.STELLAR_MAINNET_HORIZON_URL) {
      ctx.addIssue({ code: "custom", path: ["STELLAR_MAINNET_HORIZON_URL"], message: "TIDEMIND_DATA_SOURCE=live needs a mainnet Horizon URL" });
    }
    if (env.ADMIN_STORE === "postgres" && !env.DATABASE_URL) {
      ctx.addIssue({ code: "custom", path: ["ADMIN_STORE"], message: "ADMIN_STORE=postgres needs DATABASE_URL" });
    }
  });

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
