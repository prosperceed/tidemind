import "server-only";
import { getServerEnv } from "../env";
import { FixturePriceSource } from "./adapters/fixture-prices";
import { FixtureVenueAdapter } from "./adapters/fixture-venue";
import { FIXTURE_ASSETS, VENUE_INFO, type FixtureVenueId } from "@tidemind/fixtures";
import type { MarketContext } from "./types";

export function createFixtureMarketContext(): MarketContext {
  const venueIds = Object.keys(VENUE_INFO) as FixtureVenueId[];
  return {
    source: "fixture",
    assets: FIXTURE_ASSETS,
    adapters: venueIds.map((id) => new FixtureVenueAdapter(id)),
    prices: new FixturePriceSource(),
  };
}

let context: MarketContext | null = null;

/**
 * The single place that decides where market data comes from. Phase 1 only
 * supports fixtures; live Horizon, RPC and venue adapters register here later.
 */
export function getMarketContext(): MarketContext {
  if (context) return context;
  const env = getServerEnv();
  switch (env.TIDEMIND_DATA_SOURCE) {
    case "fixture":
      context = createFixtureMarketContext();
      return context;
  }
}
