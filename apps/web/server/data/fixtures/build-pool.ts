import type { BookLevel } from "../pricing/amm";
import type { PoolState } from "../types";
import { fixtureAsset, poolSpecId, type PoolSpec } from "@tidemind/fixtures";

const BOOK_LEVELS = 40;

/**
 * Builds one side of a synthetic book. Levels get further apart and larger
 * away from mid (the outermost sits about 10% out), which is roughly how
 * real books thin near the touch and thicken behind it.
 */
function bookSide(mid: number, spreadBps: number, totalBase: number, direction: 1 | -1): BookLevel[] {
  const weights = Array.from({ length: BOOK_LEVELS }, (_, i) => 0.4 + i * 0.1);
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  return weights.map((weight, i) => ({
    price: mid * (1 + (direction * (spreadBps / 2 + 3 * i ** 1.6)) / 10_000),
    amount: (totalBase * weight) / weightSum,
  }));
}

/** Turns a fixture spec into normalized pool state. Deterministic for a given `now`. */
export function buildFixturePool(spec: PoolSpec, now: Date): PoolState {
  const base = fixtureAsset(spec.base);
  const quote = fixtureAsset(spec.quote);
  const skew = 1 + spec.skewBps / 10_000;
  const referenceMid = (base.referencePriceUsd / quote.referencePriceUsd) * skew;
  const common = {
    id: poolSpecId(spec),
    venueId: spec.venue,
    base: spec.base,
    quote: spec.quote,
    tvlUsd: spec.tvlUsd,
    updatedAt: new Date(now.getTime() - spec.staleMinutes * 60_000),
  };
  const halfUsd = spec.tvlUsd / 2;

  switch (spec.model) {
    case "orderbook": {
      const baseAmount = halfUsd / base.referencePriceUsd;
      return {
        ...common,
        model: "orderbook",
        feeBps: 0,
        bids: bookSide(referenceMid, spec.spreadBps, baseAmount, -1),
        asks: bookSide(referenceMid, spec.spreadBps, baseAmount, 1),
      };
    }
    case "constant-product": {
      const quoteReserve = halfUsd / quote.referencePriceUsd;
      return {
        ...common,
        model: "constant-product",
        feeBps: spec.feeBps,
        reserves: { base: quoteReserve / referenceMid, quote: quoteReserve },
      };
    }
    case "stable":
      return {
        ...common,
        model: "stable",
        feeBps: spec.feeBps,
        amp: spec.amp,
        rates: { base: base.referencePriceUsd * skew, quote: quote.referencePriceUsd },
        reserves: { base: halfUsd / base.referencePriceUsd, quote: halfUsd / quote.referencePriceUsd },
      };
    case "weighted": {
      const quoteWeight = 1 - spec.baseWeight;
      const quoteReserve = (spec.tvlUsd * quoteWeight) / quote.referencePriceUsd;
      return {
        ...common,
        model: "weighted",
        feeBps: spec.feeBps,
        weights: { base: spec.baseWeight, quote: quoteWeight },
        reserves: {
          base: ((quoteReserve / quoteWeight) * spec.baseWeight) / referenceMid,
          quote: quoteReserve,
        },
      };
    }
  }
}
