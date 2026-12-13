CREATE TABLE "swap_preparations" (
	"hash" varchar(64) PRIMARY KEY NOT NULL,
	"public_key" varchar(56) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "swap_preparations_hash_format" CHECK ("swap_preparations"."hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE INDEX "swap_preparations_expires_idx" ON "swap_preparations" USING btree ("expires_at");