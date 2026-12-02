import type { AssetId, VenueStatus } from "@tidemind/schemas";
import { VENUE_INFO } from "@tidemind/fixtures";
import { quotePool } from "../pricing/pool";
import type { AdapterContext, PoolState, VenueAdapter } from "../types";
import { canonicalAsset } from "./horizon-client";
import type { Fetched, LiveMarket, LivePair } from "./market";
import type { HorizonPriceSource } from "./prices";

type Outcome<T> = { pair: LivePair; result: Fetched<T> | Error };

function statusFrom(outcomes: Outcome<unknown>[]): VenueStatus {
  const failed = outcomes.filter((outcome) => outcome.result instanceof Error).length;
  const stale = outcomes.some((outcome) => !(outcome.result instanceof Error) && outcome.result.stale);
  if (failed === outcomes.length) return "offline";
  return failed > 0 || stale ? "degraded" : "active";
}

async function prices(source: HorizonPriceSource, ctx: AdapterContext, pair: LivePair) {
  const usd = await source.getUsdPrices([pair.base.id, pair.quote.id], ctx);
  return { base: usd.get(pair.base.id) ?? 0, quote: usd.get(pair.quote.id) ?? 0 };
}

/** The Classic orderbook (SDEX), read live from Horizon's /order_book. */
export class HorizonSdexAdapter implements VenueAdapter {
  readonly id = "sdex-horizon";
  readonly mode = "live" as const;
  readonly venue = VENUE_INFO.sdex;

  constructor(
    private readonly market: LiveMarket,
    private readonly priceSource: HorizonPriceSource,
  ) {}

  async status(): Promise<VenueStatus> {
    return statusFrom(await this.market.forAllPairs((pair) => this.market.orderBook(pair)));
  }

  async listPools(ctx: AdapterContext): Promise<PoolState[]> {
    const outcomes = await this.market.forAllPairs((pair) => this.market.orderBook(pair));
    const pools: PoolState[] = [];
    for (const { pair, result } of outcomes) {
      if (result instanceof Error) continue;
      const book = result.value;
      if (book.bids.length === 0 && book.asks.length === 0) continue;
      const usd = await prices(this.priceSource, ctx, pair);
      const bids = book.bids.map((level) => ({ price: level.price, amount: level.amount / level.price }));
      const asks = book.asks.map((level) => ({ price: level.price, amount: level.amount }));
      const bidUsd = book.bids.reduce((sum, level) => sum + level.amount, 0) * usd.quote;
      const askUsd = asks.reduce((sum, level) => sum + level.amount, 0) * usd.base;
      pools.push({
        id: `sdex-${pair.base.id}-${pair.quote.id}`,
        venueId: this.venue.id,
        base: pair.base.id,
        quote: pair.quote.id,
        model: "orderbook",
        feeBps: 0,
        tvlUsd: bidUsd + askUsd,
        updatedAt: result.fetchedAt,
        bids,
        asks,
      });
    }
    return pools;
  }

  quote(pool: PoolState, assetIn: AssetId, amountIn: number) {
    return quotePool(pool, assetIn, amountIn);
  }
}

/** Classic constant-product liquidity pools, read live from Horizon's /liquidity_pools. */
export class HorizonClassicPoolAdapter implements VenueAdapter {
  readonly id = "classic-pools-horizon";
  readonly mode = "live" as const;
  readonly venue = VENUE_INFO["classic-pools"];

  constructor(
    private readonly market: LiveMarket,
    private readonly priceSource: HorizonPriceSource,
  ) {}

  async status(): Promise<VenueStatus> {
    return statusFrom(await this.market.forAllPairs((pair) => this.market.liquidityPools(pair)));
  }

  async listPools(ctx: AdapterContext): Promise<PoolState[]> {
    const outcomes = await this.market.forAllPairs((pair) => this.market.liquidityPools(pair));
    const pools: PoolState[] = [];
    for (const { pair, result } of outcomes) {
      if (result instanceof Error) continue;
      const usd = await prices(this.priceSource, ctx, pair);
      for (const record of result.value) {
        if (record.type !== "constant_product") continue;
        const base = record.reserves.find((reserve) => reserve.asset === canonicalAsset(pair.base))?.amount ?? 0;
        const quote = record.reserves.find((reserve) => reserve.asset === canonicalAsset(pair.quote))?.amount ?? 0;
        if (base <= 0 || quote <= 0) continue;
        pools.push({
          id: `classic-${record.id.slice(0, 16)}`,
          venueId: this.venue.id,
          base: pair.base.id,
          quote: pair.quote.id,
          model: "constant-product",
          feeBps: record.fee_bp,
          tvlUsd: base * usd.base + quote * usd.quote,
          updatedAt: result.fetchedAt,
          reserves: { base, quote },
        });
      }
    }
    return pools;
  }

  quote(pool: PoolState, assetIn: AssetId, amountIn: number) {
    return quotePool(pool, assetIn, amountIn);
  }
}
