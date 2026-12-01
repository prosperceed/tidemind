import type { AssetId } from "@tidemind/schemas";
import { buildFixturePool } from "../fixtures/build-pool";
import { FIXTURE_POOLS, FIXTURE_VENUE_STATUS, VENUE_INFO, type FixtureVenueId } from "@tidemind/fixtures";
import { quotePool } from "../pricing/pool";
import type { AdapterContext, PoolState, VenueAdapter } from "../types";

/**
 * Venue adapter backed by the synthetic pools in fixtures/pools.ts. It goes
 * through the same interface as a live adapter, so routes and screens cannot
 * tell the difference except through the `mode` flag, which the UI shows.
 */
export class FixtureVenueAdapter implements VenueAdapter {
  readonly mode = "fixture" as const;
  readonly id: string;
  readonly venue: (typeof VENUE_INFO)[FixtureVenueId];
  private readonly venueId: FixtureVenueId;

  constructor(venueId: FixtureVenueId) {
    this.venueId = venueId;
    this.venue = VENUE_INFO[venueId];
    this.id = `${venueId}-fixture`;
  }

  async status(_ctx: AdapterContext) {
    return FIXTURE_VENUE_STATUS[this.venueId];
  }

  async listPools(ctx: AdapterContext): Promise<PoolState[]> {
    return FIXTURE_POOLS.filter((spec) => spec.venue === this.venueId).map((spec) => buildFixturePool(spec, ctx.now));
  }

  quote(pool: PoolState, assetIn: AssetId, amountIn: number) {
    return quotePool(pool, assetIn, amountIn);
  }
}
