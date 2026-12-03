import type { HorizonClient } from "./live/horizon-client";
import type { AdapterMode, Asset, AssetId, DataSource, PoolModel, VenueStatus } from "@tidemind/schemas";
import type { VenueInfo } from "@tidemind/fixtures";
import type { BookLevel, SwapResult } from "./pricing/amm";

type PoolCommon = {
  id: string;
  venueId: string;
  base: AssetId;
  quote: AssetId;
  model: Exclude<PoolModel, "concentrated">;
  feeBps: number;
  tvlUsd: number;
  updatedAt: Date;
};

/** Normalized pool state. Every venue adapter maps its native data into one of these. */
export type PoolState =
  | (PoolCommon & {
      model: "orderbook";
      /** Bids: price in quote per base, amount in base. Best first. */
      bids: BookLevel[];
      /** Asks: price in quote per base, amount in base. Best first. */
      asks: BookLevel[];
    })
  | (PoolCommon & { model: "constant-product"; reserves: { base: number; quote: number } })
  | (PoolCommon & {
      model: "stable";
      reserves: { base: number; quote: number };
      amp: number;
      /** USD per unit, used to normalize balances for pegs that are not 1:1. */
      rates: { base: number; quote: number };
    })
  | (PoolCommon & {
      model: "weighted";
      reserves: { base: number; quote: number };
      weights: { base: number; quote: number };
    });

export type AdapterContext = {
  now: Date;
  signal?: AbortSignal;
};

/**
 * One liquidity venue. Adapters fetch and normalize pool state; they never
 * sign or submit anything. Add a venue by implementing this interface and
 * registering it in data/registry.ts. See docs/extending.md.
 */
export interface VenueAdapter {
  readonly id: string;
  readonly mode: AdapterMode;
  readonly venue: VenueInfo;
  status(ctx: AdapterContext): Promise<VenueStatus>;
  listPools(ctx: AdapterContext): Promise<PoolState[]>;
  /** Simulates selling `amountIn` of `assetIn` into the pool. Pure, no I/O. */
  quote(pool: PoolState, assetIn: AssetId, amountIn: number): SwapResult;
}

/** Reference USD prices, used for analytics and USD normalization only. */
export interface PriceSource {
  readonly id: string;
  readonly mode: AdapterMode;
  getUsdPrices(assetIds: readonly AssetId[], ctx: AdapterContext): Promise<Map<AssetId, number>>;
}

/** 24-hour USD volume per pair id. Optional: fixture data synthesizes per-pool volume instead. */
export interface VolumeSource {
  readonly id: string;
  getPairVolumesUsd(ctx: AdapterContext): Promise<Map<string, number>>;
}

export type MarketContext = {
  source: DataSource;
  /** Static asset metadata. Live contexts carry referencePriceUsd 0; real prices come from `prices`. */
  assets: readonly Asset[];
  adapters: readonly VenueAdapter[];
  prices: PriceSource;
  volumes: VolumeSource | null;
  /** Venues known to Tidemind that this context cannot serve yet, shown as contributor opportunities. */
  plannedVenues: readonly string[];
  /** Horizon for the live network, used to prepare and submit swaps. Null for fixtures. */
  horizon: HorizonClient | null;
};
