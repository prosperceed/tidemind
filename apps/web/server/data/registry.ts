import "server-only";
import { FIXTURE_ASSETS, VENUE_INFO, type FixtureVenueId } from "@tidemind/fixtures";
import type { Network } from "@tidemind/schemas";
import { getServerEnv } from "../env";
import { FixturePriceSource } from "./adapters/fixture-prices";
import { FixtureVenueAdapter } from "./adapters/fixture-venue";
import { HorizonClassicPoolAdapter, HorizonSdexAdapter } from "./live/adapters";
import { MAINNET_ASSETS } from "./live/assets";
import { createHorizonClient } from "./live/horizon-client";
import { LiveMarket } from "./live/market";
import { HorizonPriceSource } from "./live/prices";
import { HorizonVolumeSource } from "./live/volumes";
import type { MarketContext } from "./types";

export function createFixtureMarketContext(): MarketContext {
  const venueIds = Object.keys(VENUE_INFO) as FixtureVenueId[];
  return {
    source: "fixture",
    assets: FIXTURE_ASSETS,
    adapters: venueIds.map((id) => new FixtureVenueAdapter(id)),
    prices: new FixturePriceSource(),
    volumes: null,
    plannedVenues: [],
    horizon: null,
  };
}

/**
 * Live mainnet context: the SDEX and Classic pools read from Horizon, prices
 * and volumes derived from the same data. Soroban AMMs are listed as planned;
 * their adapters are open contributor issues on GitHub (#2, #3).
 */
export function createLiveMarketContext(horizonUrl: string, fetchImpl?: typeof fetch): MarketContext {
  const horizon = createHorizonClient({ baseUrl: horizonUrl, fetch: fetchImpl });
  const market = new LiveMarket(horizon);
  const prices = new HorizonPriceSource(market);
  return {
    source: "live",
    assets: MAINNET_ASSETS.map((asset) => ({ ...asset, referencePriceUsd: 0 })),
    adapters: [new HorizonSdexAdapter(market, prices), new HorizonClassicPoolAdapter(market, prices)],
    prices,
    volumes: new HorizonVolumeSource(market, prices),
    plannedVenues: ["soroswap", "aquarius", "phoenix", "comet"],
    horizon,
  };
}

let fixture: MarketContext | null = null;
let live: { horizonUrl: string; context: MarketContext } | null = null;

/**
 * The single place that decides where market data comes from. With
 * TIDEMIND_DATA_SOURCE=live, mainnet reads Horizon. Testnet has no real
 * markets, so it always serves the labelled fixtures.
 */
export function getMarketContext(network: Network): MarketContext {
  const env = getServerEnv();
  if (env.TIDEMIND_DATA_SOURCE === "live" && network === "mainnet" && env.STELLAR_MAINNET_HORIZON_URL) {
    if (live?.horizonUrl !== env.STELLAR_MAINNET_HORIZON_URL) {
      live = { horizonUrl: env.STELLAR_MAINNET_HORIZON_URL, context: createLiveMarketContext(env.STELLAR_MAINNET_HORIZON_URL) };
    }
    return live.context;
  }
  fixture ??= createFixtureMarketContext();
  return fixture;
}

export function resetMarketContextsForTests(): void {
  fixture = null;
  live = null;
}
