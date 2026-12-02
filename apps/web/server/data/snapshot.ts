import { pairId, type AssetId, type VenueStatus } from "@tidemind/schemas";
import type { MarketContext, PoolState, VenueAdapter } from "./types";

export type MarketSnapshot = {
  now: Date;
  context: MarketContext;
  pools: PoolState[];
  adapters: Map<string, VenueAdapter>;
  statuses: Map<string, VenueStatus>;
  usd: Map<AssetId, number>;
  /** USD volume per pair id when the source provides it; null for fixtures. */
  pairVolumes: Map<string, number> | null;
};

/**
 * Loads every adapter's pools and statuses once per request. Admin overrides
 * replace an adapter's own status. Offline venues are kept in `statuses` but
 * their pools are left out of routing.
 */
export async function loadSnapshot(
  context: MarketContext,
  now: Date,
  signal?: AbortSignal,
  overrides: ReadonlyMap<string, VenueStatus> = new Map(),
): Promise<MarketSnapshot> {
  const ctx = { now, signal };
  const results = await Promise.all(
    context.adapters.map(async (adapter) => {
      const status = overrides.get(adapter.venue.id) ?? (await adapter.status(ctx));
      const pools = status === "offline" ? [] : await adapter.listPools(ctx);
      return { adapter, status, pools };
    }),
  );

  const [usd, pairVolumes] = await Promise.all([
    context.prices.getUsdPrices(
      context.assets.map((asset) => asset.id),
      ctx,
    ),
    context.volumes ? context.volumes.getPairVolumesUsd(ctx).catch(() => null) : Promise.resolve(null),
  ]);

  return {
    now,
    context,
    pools: results.flatMap((result) => result.pools),
    adapters: new Map(results.map((result) => [result.adapter.venue.id, result.adapter])),
    statuses: new Map(results.map((result) => [result.adapter.venue.id, result.status])),
    usd,
    pairVolumes,
  };
}

export function usdPrice(snapshot: MarketSnapshot, assetId: AssetId): number {
  const price = snapshot.usd.get(assetId);
  if (price === undefined) throw new Error(`No USD reference price for ${assetId}`);
  return price;
}

export function poolPairId(pool: PoolState): string {
  return pairId(pool.base, pool.quote);
}

export function assetCode(snapshot: MarketSnapshot, assetId: AssetId): string {
  return snapshot.context.assets.find((asset) => asset.id === assetId)?.code ?? assetId.toUpperCase();
}
