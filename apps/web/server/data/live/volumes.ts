import type { AdapterContext, VolumeSource } from "../types";
import type { LiveMarket } from "./market";
import type { HorizonPriceSource } from "./prices";

/**
 * 24-hour USD volume per pair from Horizon trade aggregations (hourly
 * buckets). Horizon reports pair volume across the SDEX and Classic pools
 * together, so volume is attributed to the pair, not to a venue.
 */
export class HorizonVolumeSource implements VolumeSource {
  readonly id = "horizon-trade-aggregations";

  constructor(
    private readonly market: LiveMarket,
    private readonly prices: HorizonPriceSource,
  ) {}

  async getPairVolumesUsd(ctx: AdapterContext): Promise<Map<string, number>> {
    const usd = await this.prices.getUsdPrices(this.market.pairs.map((pair) => pair.quote.id), ctx);
    const outcomes = await this.market.forAllPairs((pair) => this.market.volume(pair));
    const volumes = new Map<string, number>();
    for (const { pair, result } of outcomes) {
      const price = usd.get(pair.quote.id);
      if (result instanceof Error || price === undefined) continue;
      volumes.set(pair.id, result.value.counter * price);
    }
    return volumes;
  }
}
