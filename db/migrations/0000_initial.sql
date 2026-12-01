CREATE TYPE "public"."ai_origin" AS ENUM('model', 'cache', 'fallback');--> statement-breakpoint
CREATE TYPE "public"."alert_kind" AS ENUM('liquidity-gap', 'anomaly', 'manipulation-risk', 'depth-forecast', 'venue');--> statement-breakpoint
CREATE TYPE "public"."asset_kind" AS ENUM('native', 'classic', 'soroban');--> statement-breakpoint
CREATE TYPE "public"."network" AS ENUM('testnet', 'mainnet');--> statement-breakpoint
CREATE TYPE "public"."pool_model" AS ENUM('orderbook', 'constant-product', 'stable', 'weighted', 'concentrated');--> statement-breakpoint
CREATE TYPE "public"."severity" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."simulation_kind" AS ENUM('backtest', 'quoting');--> statement-breakpoint
CREATE TYPE "public"."simulation_status" AS ENUM('queued', 'running', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."text_origin" AS ENUM('model', 'template');--> statement-breakpoint
CREATE TYPE "public"."venue_kind" AS ENUM('sdex', 'classic-pool', 'soroban-amm');--> statement-breakpoint
CREATE TYPE "public"."venue_status" AS ENUM('active', 'degraded', 'offline');--> statement-breakpoint
CREATE TABLE "agent_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wallet_profile_id" uuid,
	"agent" text NOT NULL,
	"mode" text DEFAULT 'simulation' NOT NULL,
	"strategy" jsonb NOT NULL,
	"limits" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_configs_simulation_only" CHECK ("agent_configs"."mode" = 'simulation')
);
--> statement-breakpoint
CREATE TABLE "ai_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"agent" text NOT NULL,
	"prompt_version" text NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"value" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_requests" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"agent" text NOT NULL,
	"prompt_version" text NOT NULL,
	"input_hash" varchar(64) NOT NULL,
	"origin" "ai_origin" NOT NULL,
	"provider" text NOT NULL,
	"model" text,
	"fallback_reason" text,
	"latency_ms" integer,
	"prompt_tokens" integer,
	"completion_tokens" integer,
	"cache_hit" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"network" "network" NOT NULL,
	"kind" "alert_kind" NOT NULL,
	"severity" "severity" NOT NULL,
	"pair_id" text,
	"venue_id" text,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"signals" jsonb NOT NULL,
	"detector_id" text NOT NULL,
	"detector_version" text NOT NULL,
	"text_origin" text_origin NOT NULL,
	"text_provider" text NOT NULL,
	"prompt_version" text,
	"detected_at" timestamp with time zone NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "assets" (
	"id" text PRIMARY KEY NOT NULL,
	"network" "network" NOT NULL,
	"code" varchar(12) NOT NULL,
	"name" text NOT NULL,
	"kind" "asset_kind" NOT NULL,
	"issuer" varchar(56),
	"contract_id" varchar(56),
	"domain" text,
	"decimals" smallint DEFAULT 7 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assets_issuer_format" CHECK ("assets"."issuer" is null or "assets"."issuer" ~ '^G[A-Z2-7]{55}$'),
	CONSTRAINT "assets_contract_format" CHECK ("assets"."contract_id" is null or "assets"."contract_id" ~ '^C[A-Z2-7]{55}$')
);
--> statement-breakpoint
CREATE TABLE "depth_snapshots" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"pool_id" text NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"ledger" integer,
	"mid_price" numeric(38, 14) NOT NULL,
	"depth_usd_2pct" numeric(20, 2) NOT NULL,
	"spread_bps" numeric(10, 4) NOT NULL,
	"tvl_usd" numeric(20, 2) NOT NULL,
	"state" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pools" (
	"id" text PRIMARY KEY NOT NULL,
	"network" "network" NOT NULL,
	"venue_id" text NOT NULL,
	"base_asset_id" text NOT NULL,
	"quote_asset_id" text NOT NULL,
	"model" "pool_model" NOT NULL,
	"fee_bps" numeric(8, 2) NOT NULL,
	"external_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"network" "network" NOT NULL,
	"from_asset_id" text NOT NULL,
	"to_asset_id" text NOT NULL,
	"amount_in" numeric(30, 7) NOT NULL,
	"best_amount_out" numeric(30, 7),
	"request" jsonb NOT NULL,
	"routes" jsonb NOT NULL,
	"quoted_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_routes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wallet_profile_id" uuid,
	"name" text NOT NULL,
	"from_asset_id" text NOT NULL,
	"to_asset_id" text NOT NULL,
	"amount" numeric(30, 7) NOT NULL,
	"params" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "simulation_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"simulation_id" uuid NOT NULL,
	"summary" jsonb NOT NULL,
	"series" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "simulation_results_simulation_id_unique" UNIQUE("simulation_id")
);
--> statement-breakpoint
CREATE TABLE "simulations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "simulation_kind" NOT NULL,
	"status" "simulation_status" DEFAULT 'queued' NOT NULL,
	"config" jsonb NOT NULL,
	"dataset_source" text NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "venues" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" "venue_kind" NOT NULL,
	"models" "pool_model"[] NOT NULL,
	"docs_url" text NOT NULL,
	"adapter_id" text NOT NULL,
	"status" "venue_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallet_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"public_key" varchar(56) NOT NULL,
	"network" "network" NOT NULL,
	"label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone,
	CONSTRAINT "wallet_profiles_public_key_format" CHECK ("wallet_profiles"."public_key" ~ '^G[A-Z2-7]{55}$')
);
--> statement-breakpoint
ALTER TABLE "agent_configs" ADD CONSTRAINT "agent_configs_wallet_profile_id_wallet_profiles_id_fk" FOREIGN KEY ("wallet_profile_id") REFERENCES "public"."wallet_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "depth_snapshots" ADD CONSTRAINT "depth_snapshots_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_base_asset_id_assets_id_fk" FOREIGN KEY ("base_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_quote_asset_id_assets_id_fk" FOREIGN KEY ("quote_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_snapshots" ADD CONSTRAINT "quote_snapshots_from_asset_id_assets_id_fk" FOREIGN KEY ("from_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_snapshots" ADD CONSTRAINT "quote_snapshots_to_asset_id_assets_id_fk" FOREIGN KEY ("to_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_routes" ADD CONSTRAINT "saved_routes_wallet_profile_id_wallet_profiles_id_fk" FOREIGN KEY ("wallet_profile_id") REFERENCES "public"."wallet_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_routes" ADD CONSTRAINT "saved_routes_from_asset_id_assets_id_fk" FOREIGN KEY ("from_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_routes" ADD CONSTRAINT "saved_routes_to_asset_id_assets_id_fk" FOREIGN KEY ("to_asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulation_results" ADD CONSTRAINT "simulation_results_simulation_id_simulations_id_fk" FOREIGN KEY ("simulation_id") REFERENCES "public"."simulations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_cache_expires_idx" ON "ai_cache" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "ai_requests_agent_time_idx" ON "ai_requests" USING btree ("agent","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "alerts_detected_idx" ON "alerts" USING btree ("detected_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "alerts_pair_idx" ON "alerts" USING btree ("pair_id");--> statement-breakpoint
CREATE UNIQUE INDEX "assets_network_code_issuer_idx" ON "assets" USING btree ("network","code","issuer");--> statement-breakpoint
CREATE INDEX "depth_snapshots_pool_time_idx" ON "depth_snapshots" USING btree ("pool_id","captured_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "pools_venue_idx" ON "pools" USING btree ("venue_id");--> statement-breakpoint
CREATE INDEX "pools_pair_idx" ON "pools" USING btree ("base_asset_id","quote_asset_id");--> statement-breakpoint
CREATE INDEX "quote_snapshots_pair_time_idx" ON "quote_snapshots" USING btree ("from_asset_id","to_asset_id","quoted_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "simulations_created_idx" ON "simulations" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "wallet_profiles_key_network_idx" ON "wallet_profiles" USING btree ("public_key","network");