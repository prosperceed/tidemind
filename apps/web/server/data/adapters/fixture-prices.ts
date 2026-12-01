import type { AssetId } from "@tidemind/schemas";
import { FIXTURE_ASSETS } from "@tidemind/fixtures";
import type { AdapterContext, PriceSource } from "../types";

/** Reference prices from the fixture asset list. Illustrative, not market data. */
export class FixturePriceSource implements PriceSource {
  readonly id = "fixture-prices";
  readonly mode = "fixture" as const;

  async getUsdPrices(assetIds: readonly AssetId[], _ctx: AdapterContext): Promise<Map<AssetId, number>> {
    const prices = new Map<AssetId, number>();
    for (const id of assetIds) {
      const asset = FIXTURE_ASSETS.find((candidate) => candidate.id === id);
      if (asset) prices.set(id, asset.referencePriceUsd);
    }
    return prices;
  }
}
