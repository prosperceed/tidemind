import type { AssetId } from "@tidemind/schemas";
import type { AdapterContext, PriceSource } from "../types";
import { HorizonError, canonicalAsset, type HorizonPool, type OrderBook } from "./horizon-client";
import type { LiveMarket, LivePair } from "./market";

/** Above this spread a book mid is too unreliable to anchor a price; use the pool instead. */
const MAX_BOOK_SPREAD_BPS = 200;

/** Quote per base from the book mid when tight, otherwise from the Classic pool spot price. */
export function referencePrice(pair: LivePair, book: OrderBook | null, pools: HorizonPool[] | null): number | null {
  const bid = book?.bids[0]?.price;
  const ask = book?.asks[0]?.price;
  const bookMid = bid && ask ? (bid + ask) / 2 : null;
  const bookSpread = bid && ask ? ((ask - bid) / ((ask + bid) / 2)) * 10_000 : Number.POSITIVE_INFINITY;
  if (bookMid && bookSpread <= MAX_BOOK_SPREAD_BPS) return bookMid;

  const pool = pools?.[0];
  if (pool) {
    const base = pool.reserves.find((reserve) => reserve.asset === canonicalAsset(pair.base))?.amount;
    const quote = pool.reserves.find((reserve) => reserve.asset === canonicalAsset(pair.quote))?.amount;
    if (base && quote) return quote / base;
  }
  return bookMid;
}

/**
 * USD reference prices derived from Stellar markets: USDC is taken as $1,
 * and every other asset is priced through tracked pairs from there. Used for
 * analytics and USD normalization only, never for execution.
 */
export class HorizonPriceSource implements PriceSource {
  readonly id = "horizon-prices";
  readonly mode = "live" as const;

  constructor(private readonly market: LiveMarket) {}

  async getUsdPrices(assetIds: readonly AssetId[], _ctx: AdapterContext): Promise<Map<AssetId, number>> {
    const refs = await Promise.all(
      this.market.pairs.map(async (pair) => {
        const [book, pools] = await Promise.allSettled([this.market.orderBook(pair), this.market.liquidityPools(pair)]);
        const price = referencePrice(
          pair,
          book.status === "fulfilled" ? book.value.value : null,
          pools.status === "fulfilled" ? pools.value.value : null,
        );
        return { pair, price, reachable: book.status === "fulfilled" || pools.status === "fulfilled" };
      }),
    );
    if (!refs.some((ref) => ref.reachable)) {
      throw new HorizonError("No Stellar market data could be loaded");
    }

    const usd = new Map<AssetId, number>([["usdc", 1]]);
    for (let pass = 0; pass < refs.length; pass += 1) {
      let progressed = false;
      for (const { pair, price } of refs) {
        if (!price || price <= 0) continue;
        const base = usd.get(pair.base.id);
        const quote = usd.get(pair.quote.id);
        if (quote !== undefined && base === undefined) {
          usd.set(pair.base.id, price * quote);
          progressed = true;
        } else if (base !== undefined && quote === undefined) {
          usd.set(pair.quote.id, base / price);
          progressed = true;
        }
      }
      if (!progressed) break;
    }

    return new Map([...usd].filter(([id]) => assetIds.includes(id)));
  }
}
