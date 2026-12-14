import "server-only";
import { z } from "zod";
import { AiConfigSchema } from "@tidemind/ai";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const BaseEnvSchema = z.object({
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
    /** Lets signed-in wallets execute Classic swaps on mainnet. Off unless set to "true". */
    SWAPS_ENABLED: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).default("false")).transform((value) => value === "true"),
    /** Tidemind's fee on Classic swaps, in bps of the input. Capped at 50 (0.5%). */
    SWAP_FEE_BPS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).max(50).default(0)),
    /** Account that receives the swap fee. Needs a trustline for each asset it should collect. */
    SWAP_FEE_TREASURY: z.preprocess(emptyToUndefined, z.string().regex(/^G[A-Z2-7]{55}$/, "Expected a Stellar public key (G...)").optional()),
});

const ServerEnvSchema = BaseEnvSchema.and(AiConfigSchema)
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

/**
 * Why swaps cannot run with this env, or null. Kept out of the schema on
 * purpose: a swap setting that does not fit only turns swaps off, it never
 * takes sign-in and market data down with it. Names settings, never values.
 */
export function swapsMisconfiguration(env: ServerEnv): string | null {
  if (!env.SWAPS_ENABLED) return null;
  if (env.TIDEMIND_DATA_SOURCE !== "live") return "SWAPS_ENABLED needs TIDEMIND_DATA_SOURCE=live: fixture routes cannot be executed";
  if (env.SWAP_FEE_BPS > 0 && !env.SWAP_FEE_TREASURY) return "SWAP_FEE_BPS above 0 needs SWAP_FEE_TREASURY";
  return null;
}

/**
 * Thrown when the server environment is invalid. `keys` names the settings at
 * fault (never their values), so the API can say what to fix without leaking
 * configuration.
 */
export class ServerEnvError extends Error {
  readonly keys: string[];

  constructor(message: string, keys: string[]) {
    super(message);
    this.name = "ServerEnvError";
    this.keys = keys;
  }
}

const ENV_KEYS = [...Object.keys(BaseEnvSchema.shape), ...Object.keys(AiConfigSchema.shape)];

let cached: { fingerprint: string; env: ServerEnv } | null = null;

function fingerprint(): string {
  return ENV_KEYS.map((key) => `${key}=${process.env[key] ?? ""}`).join("\n");
}

/**
 * Parses and caches server env. Throws with every problem listed if invalid.
 * `next dev` reloads .env into process.env when the file changes, so the cache
 * is keyed on the values it read: an edited .env takes effect without a
 * restart, and callers that build state from the env can compare identity.
 */
export function getServerEnv(): ServerEnv {
  const current = fingerprint();
  if (cached?.fingerprint === current) return cached.env;
  const result = ServerEnvSchema.safeParse(process.env);
  if (!result.success) {
    const keys = [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? "env")))];
    throw new ServerEnvError(`Invalid server environment:\n${z.prettifyError(result.error)}`, keys);
  }
  cached = { fingerprint: current, env: result.data };
  return cached.env;
}

export function resetServerEnvForTests(): void {
  cached = null;
}
