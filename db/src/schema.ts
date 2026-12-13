import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const networkEnum = pgEnum("network", ["testnet", "mainnet"]);
export const assetKindEnum = pgEnum("asset_kind", ["native", "classic", "soroban"]);
export const venueKindEnum = pgEnum("venue_kind", ["sdex", "classic-pool", "soroban-amm"]);
export const venueStatusEnum = pgEnum("venue_status", ["active", "degraded", "offline"]);
export const poolModelEnum = pgEnum("pool_model", ["orderbook", "constant-product", "stable", "weighted", "concentrated"]);
export const severityEnum = pgEnum("severity", ["low", "medium", "high"]);
export const alertKindEnum = pgEnum("alert_kind", ["liquidity-gap", "anomaly", "manipulation-risk", "depth-forecast", "venue"]);
export const textOriginEnum = pgEnum("text_origin", ["model", "template"]);
export const simulationKindEnum = pgEnum("simulation_kind", ["backtest", "quoting"]);
export const simulationStatusEnum = pgEnum("simulation_status", ["queued", "running", "completed", "failed"]);
export const aiOriginEnum = pgEnum("ai_origin", ["model", "cache", "fallback"]);

/** Assets. Classic assets are identified by code and issuer; Soroban tokens by contract id. */
export const assets = pgTable(
  "assets",
  {
    id: text("id").primaryKey(),
    network: networkEnum("network").notNull(),
    code: varchar("code", { length: 12 }).notNull(),
    name: text("name").notNull(),
    kind: assetKindEnum("kind").notNull(),
    issuer: varchar("issuer", { length: 56 }),
    contractId: varchar("contract_id", { length: 56 }),
    domain: text("domain"),
    decimals: smallint("decimals").notNull().default(7),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("assets_network_code_issuer_idx").on(table.network, table.code, table.issuer),
    check("assets_issuer_format", sql`${table.issuer} is null or ${table.issuer} ~ '^G[A-Z2-7]{55}$'`),
    check("assets_contract_format", sql`${table.contractId} is null or ${table.contractId} ~ '^C[A-Z2-7]{55}$'`),
  ],
);

export const venues = pgTable("venues", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  kind: venueKindEnum("kind").notNull(),
  models: poolModelEnum("models").array().notNull(),
  docsUrl: text("docs_url").notNull(),
  adapterId: text("adapter_id").notNull(),
  status: venueStatusEnum("status").notNull().default("active"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const pools = pgTable(
  "pools",
  {
    id: text("id").primaryKey(),
    network: networkEnum("network").notNull(),
    venueId: text("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    baseAssetId: text("base_asset_id")
      .notNull()
      .references(() => assets.id),
    quoteAssetId: text("quote_asset_id")
      .notNull()
      .references(() => assets.id),
    model: poolModelEnum("model").notNull(),
    feeBps: numeric("fee_bps", { precision: 8, scale: 2 }).notNull(),
    /** On-chain identifier: liquidity pool id for Classic pools, contract id for Soroban pools. */
    externalId: text("external_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("pools_venue_idx").on(table.venueId),
    index("pools_pair_idx").on(table.baseAssetId, table.quoteAssetId),
  ],
);

/** Time series of pool liquidity. The simulator replays these. */
export const depthSnapshots = pgTable(
  "depth_snapshots",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    poolId: text("pool_id")
      .notNull()
      .references(() => pools.id, { onDelete: "cascade" }),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
    ledger: integer("ledger"),
    midPrice: numeric("mid_price", { precision: 38, scale: 14 }).notNull(),
    depthUsd2pct: numeric("depth_usd_2pct", { precision: 20, scale: 2 }).notNull(),
    spreadBps: numeric("spread_bps", { precision: 10, scale: 4 }).notNull(),
    tvlUsd: numeric("tvl_usd", { precision: 20, scale: 2 }).notNull(),
    /** Raw normalized state: reserves for AMMs, price levels for orderbooks. */
    state: jsonb("state").notNull(),
  },
  (table) => [index("depth_snapshots_pool_time_idx").on(table.poolId, table.capturedAt.desc())],
);

/** Router results, kept for audit and for replaying route quality over time. */
export const quoteSnapshots = pgTable(
  "quote_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    network: networkEnum("network").notNull(),
    fromAssetId: text("from_asset_id")
      .notNull()
      .references(() => assets.id),
    toAssetId: text("to_asset_id")
      .notNull()
      .references(() => assets.id),
    amountIn: numeric("amount_in", { precision: 30, scale: 7 }).notNull(),
    bestAmountOut: numeric("best_amount_out", { precision: 30, scale: 7 }),
    request: jsonb("request").notNull(),
    routes: jsonb("routes").notNull(),
    quotedAt: timestamp("quoted_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("quote_snapshots_pair_time_idx").on(table.fromAssetId, table.toAssetId, table.quotedAt.desc())],
);

/** Public keys only. Never store secrets, seeds or private keys anywhere in this database. */
export const walletProfiles = pgTable(
  "wallet_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    publicKey: varchar("public_key", { length: 56 }).notNull(),
    network: networkEnum("network").notNull(),
    label: text("label"),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("wallet_profiles_key_network_idx").on(table.publicKey, table.network),
    check("wallet_profiles_public_key_format", sql`${table.publicKey} ~ '^G[A-Z2-7]{55}$'`),
  ],
);

/**
 * One-time sign-in messages. The wallet signs the stored message (SEP-53);
 * a challenge is consumed on first use and expires after a few minutes.
 */
export const walletChallenges = pgTable(
  "wallet_challenges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    publicKey: varchar("public_key", { length: 56 }).notNull(),
    network: networkEnum("network").notNull(),
    message: text("message").notNull(),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (table) => [
    index("wallet_challenges_expires_idx").on(table.expiresAt),
    check("wallet_challenges_public_key_format", sql`${table.publicKey} ~ '^G[A-Z2-7]{55}$'`),
  ],
);

/** Signed-in wallet sessions, stored as SHA-256 of the cookie token. */
export const walletSessions = pgTable(
  "wallet_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    walletProfileId: uuid("wallet_profile_id")
      .notNull()
      .references(() => walletProfiles.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("wallet_sessions_token_idx").on(table.tokenHash),
    index("wallet_sessions_profile_idx").on(table.walletProfileId),
  ],
);

/**
 * Unsigned swap transactions the server prepared, by transaction hash, until
 * they expire. Submit relays only a transaction found here for the same
 * wallet, and removes it, so each preparation is relayed at most once.
 */
export const swapPreparations = pgTable(
  "swap_preparations",
  {
    hash: varchar("hash", { length: 64 }).primaryKey(),
    publicKey: varchar("public_key", { length: 56 }).notNull(),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("swap_preparations_expires_idx").on(table.expiresAt),
    check("swap_preparations_hash_format", sql`${table.hash} ~ '^[0-9a-f]{64}$'`),
  ],
);

export const savedRoutes = pgTable("saved_routes", {
  id: uuid("id").primaryKey().defaultRandom(),
  walletProfileId: uuid("wallet_profile_id").references(() => walletProfiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  fromAssetId: text("from_asset_id")
    .notNull()
    .references(() => assets.id),
  toAssetId: text("to_asset_id")
    .notNull()
    .references(() => assets.id),
  amount: numeric("amount", { precision: 30, scale: 7 }).notNull(),
  params: jsonb("params").notNull(),
  createdAt: createdAt(),
});

export const simulations = pgTable(
  "simulations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: simulationKindEnum("kind").notNull(),
    status: simulationStatusEnum("status").notNull().default("queued"),
    config: jsonb("config").notNull(),
    datasetSource: text("dataset_source").notNull(),
    error: text("error"),
    createdAt: createdAt(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [index("simulations_created_idx").on(table.createdAt.desc())],
);

export const simulationResults = pgTable("simulation_results", {
  id: uuid("id").primaryKey().defaultRandom(),
  simulationId: uuid("simulation_id")
    .notNull()
    .unique()
    .references(() => simulations.id, { onDelete: "cascade" }),
  summary: jsonb("summary").notNull(),
  series: jsonb("series").notNull(),
  createdAt: createdAt(),
});

/** Detector findings and the text written for them, with provenance. */
export const alerts = pgTable(
  "alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    network: networkEnum("network").notNull(),
    kind: alertKindEnum("kind").notNull(),
    severity: severityEnum("severity").notNull(),
    pairId: text("pair_id"),
    venueId: text("venue_id").references(() => venues.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    signals: jsonb("signals").notNull(),
    detectorId: text("detector_id").notNull(),
    detectorVersion: text("detector_version").notNull(),
    textOrigin: textOriginEnum("text_origin").notNull(),
    textProvider: text("text_provider").notNull(),
    promptVersion: text("prompt_version"),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [
    index("alerts_detected_idx").on(table.detectedAt.desc()),
    index("alerts_pair_idx").on(table.pairId),
  ],
);

/** Quoting agent settings. Simulation is the only mode the schema allows in this phase. */
export const agentConfigs = pgTable(
  "agent_configs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    walletProfileId: uuid("wallet_profile_id").references(() => walletProfiles.id, { onDelete: "cascade" }),
    agent: text("agent").notNull(),
    mode: text("mode").notNull().default("simulation"),
    strategy: jsonb("strategy").notNull(),
    limits: jsonb("limits").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [check("agent_configs_simulation_only", sql`${table.mode} = 'simulation'`)],
);

/** Agent output cache, keyed by agent, prompt version and a hash of the inputs. */
export const aiCache = pgTable(
  "ai_cache",
  {
    key: text("key").primaryKey(),
    agent: text("agent").notNull(),
    promptVersion: text("prompt_version").notNull(),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    value: jsonb("value").notNull(),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("ai_cache_expires_idx").on(table.expiresAt)],
);

/** One row per agent call, for cost and reliability tracking. Stores an input hash, never inputs. */
export const aiRequests = pgTable(
  "ai_requests",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    agent: text("agent").notNull(),
    promptVersion: text("prompt_version").notNull(),
    inputHash: varchar("input_hash", { length: 64 }).notNull(),
    origin: aiOriginEnum("origin").notNull(),
    provider: text("provider").notNull(),
    model: text("model"),
    fallbackReason: text("fallback_reason"),
    latencyMs: integer("latency_ms"),
    promptTokens: integer("prompt_tokens"),
    completionTokens: integer("completion_tokens"),
    cacheHit: boolean("cache_hit").notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [index("ai_requests_agent_time_idx").on(table.agent, table.createdAt.desc())],
);

export const adminRoleEnum = pgEnum("admin_role", ["viewer", "operator", "owner"]);
export const adminStatusEnum = pgEnum("admin_status", ["active", "disabled"]);

/** Admin accounts. Passwords are scrypt hashes; plaintext is never stored. */
export const adminUsers = pgTable(
  "admin_users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    role: adminRoleEnum("role").notNull(),
    status: adminStatusEnum("status").notNull().default("active"),
    passwordHash: text("password_hash").notNull(),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("admin_users_email_idx").on(table.email),
    check("admin_users_email_lowercase", sql`${table.email} = lower(${table.email})`),
    check("admin_users_password_is_hash", sql`${table.passwordHash} like 'scrypt$%'`),
  ],
);

/** Sessions store a SHA-256 of the cookie token, so a database leak cannot be replayed as a login. */
export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("admin_sessions_token_idx").on(table.tokenHash),
    index("admin_sessions_user_idx").on(table.userId),
  ],
);

/** Append-only record of admin actions. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: uuid("actor_id").references(() => adminUsers.id, { onDelete: "set null" }),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: createdAt(),
  },
  (table) => [index("audit_log_created_idx").on(table.createdAt.desc()), index("audit_log_action_idx").on(table.action)],
);

/** Runtime settings admins can change without a deploy, such as the AI kill switch. */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => adminUsers.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

/** Admin overrides of a venue's adapter-reported status. No row means no override. */
export const venueOverrides = pgTable("venue_overrides", {
  venueId: text("venue_id").primaryKey(),
  status: venueStatusEnum("status").notNull(),
  reason: text("reason").notNull(),
  updatedBy: text("updated_by").notNull(),
  updatedAt: updatedAt(),
});
