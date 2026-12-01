import { FIXTURE_ASSETS, FIXTURE_POOLS, VENUE_INFO, poolSpecId } from "@tidemind/fixtures";
import { createDb } from "./client";
import { getDatabaseUrl } from "./env";
import { describeError } from "./errors";
import { assets, pools, venues } from "./schema";

/**
 * Seeds reference data for testnet: the fixture venues, assets and pools the
 * API serves in Phase 1. Idempotent: existing rows are updated, not duplicated.
 * Fixture pools carry no on-chain id, because none of them exist on chain.
 */
async function main() {
  const db = createDb(getDatabaseUrl());

  for (const venue of Object.values(VENUE_INFO)) {
    const row = {
      id: venue.id,
      name: venue.name,
      kind: venue.kind,
      models: [...venue.models],
      docsUrl: venue.docsUrl,
      adapterId: `${venue.id}-fixture`,
    };
    await db.insert(venues).values(row).onConflictDoUpdate({ target: venues.id, set: row });
  }

  for (const asset of FIXTURE_ASSETS) {
    const row = {
      id: asset.id,
      network: "testnet" as const,
      code: asset.code,
      name: asset.name,
      kind: asset.kind,
      issuer: asset.issuer,
      contractId: asset.contractId,
      domain: asset.domain,
      decimals: asset.decimals,
    };
    await db.insert(assets).values(row).onConflictDoUpdate({ target: assets.id, set: row });
  }

  for (const spec of FIXTURE_POOLS) {
    const row = {
      id: poolSpecId(spec),
      network: "testnet" as const,
      venueId: spec.venue,
      baseAssetId: spec.base,
      quoteAssetId: spec.quote,
      model: spec.model,
      feeBps: String(spec.model === "orderbook" ? 0 : spec.feeBps),
      externalId: null,
    };
    await db.insert(pools).values(row).onConflictDoUpdate({ target: pools.id, set: row });
  }

  console.info(
    `Seeded ${Object.keys(VENUE_INFO).length} venues, ${FIXTURE_ASSETS.length} assets and ${FIXTURE_POOLS.length} pools`,
  );
}

main().catch((error: unknown) => {
  console.error(describeError(error));
  process.exit(1);
});
