import type { FixtureVenueId } from "./venues";

type BaseSpec = {
  venue: FixtureVenueId;
  base: string;
  quote: string;
  tvlUsd: number;
  /** How far this pool's price sits from the reference price, in bps. */
  skewBps: number;
  /** Minutes since the fixture pool last updated. */
  staleMinutes: number;
};

export type PoolSpec =
  | (BaseSpec & { model: "orderbook"; spreadBps: number })
  | (BaseSpec & { model: "constant-product"; feeBps: number })
  | (BaseSpec & { model: "stable"; feeBps: number; amp: number })
  | (BaseSpec & { model: "weighted"; feeBps: number; baseWeight: number });

/**
 * Synthetic pools that exercise every model and the interesting cases: deep
 * majors, thin local-currency books, a degraded venue, cross-venue price
 * divergence and stale data. Sizes are illustrative, not observed.
 */
export const FIXTURE_POOLS: readonly PoolSpec[] = [
  { venue: "sdex", model: "orderbook", base: "xlm", quote: "usdc", tvlUsd: 2_400_000, spreadBps: 4, skewBps: 0, staleMinutes: 0 },
  { venue: "classic-pools", model: "constant-product", base: "xlm", quote: "usdc", tvlUsd: 6_800_000, feeBps: 30, skewBps: 3, staleMinutes: 0 },
  { venue: "soroswap", model: "constant-product", base: "xlm", quote: "usdc", tvlUsd: 3_100_000, feeBps: 30, skewBps: -6, staleMinutes: 1 },
  { venue: "aquarius", model: "constant-product", base: "xlm", quote: "usdc", tvlUsd: 4_200_000, feeBps: 10, skewBps: 8, staleMinutes: 0 },
  { venue: "phoenix", model: "constant-product", base: "xlm", quote: "usdc", tvlUsd: 640_000, feeBps: 25, skewBps: -22, staleMinutes: 42 },

  { venue: "sdex", model: "orderbook", base: "usdc", quote: "eurc", tvlUsd: 520_000, spreadBps: 12, skewBps: 0, staleMinutes: 0 },
  { venue: "aquarius", model: "stable", base: "usdc", quote: "eurc", tvlUsd: 1_900_000, feeBps: 4, amp: 85, skewBps: 2, staleMinutes: 0 },
  { venue: "phoenix", model: "stable", base: "usdc", quote: "eurc", tvlUsd: 310_000, feeBps: 5, amp: 60, skewBps: -4, staleMinutes: 42 },

  { venue: "sdex", model: "orderbook", base: "xlm", quote: "eurc", tvlUsd: 140_000, spreadBps: 28, skewBps: 0, staleMinutes: 2 },
  { venue: "classic-pools", model: "constant-product", base: "xlm", quote: "eurc", tvlUsd: 380_000, feeBps: 30, skewBps: 14, staleMinutes: 0 },

  { venue: "aquarius", model: "constant-product", base: "aqua", quote: "xlm", tvlUsd: 2_600_000, feeBps: 30, skewBps: 0, staleMinutes: 0 },
  { venue: "sdex", model: "orderbook", base: "aqua", quote: "xlm", tvlUsd: 210_000, spreadBps: 35, skewBps: 0, staleMinutes: 0 },
  { venue: "classic-pools", model: "constant-product", base: "aqua", quote: "xlm", tvlUsd: 450_000, feeBps: 30, skewBps: -18, staleMinutes: 0 },
  { venue: "aquarius", model: "constant-product", base: "aqua", quote: "usdc", tvlUsd: 820_000, feeBps: 30, skewBps: 11, staleMinutes: 0 },

  { venue: "comet", model: "weighted", base: "blnd", quote: "usdc", tvlUsd: 1_400_000, feeBps: 30, baseWeight: 0.8, skewBps: 0, staleMinutes: 0 },
  { venue: "soroswap", model: "constant-product", base: "blnd", quote: "usdc", tvlUsd: 160_000, feeBps: 30, skewBps: 46, staleMinutes: 3 },
  { venue: "sdex", model: "orderbook", base: "blnd", quote: "xlm", tvlUsd: 36_000, spreadBps: 95, skewBps: 0, staleMinutes: 6 },

  { venue: "sdex", model: "orderbook", base: "xlm", quote: "ngnc", tvlUsd: 22_000, spreadBps: 140, skewBps: 0, staleMinutes: 4 },
  { venue: "classic-pools", model: "constant-product", base: "xlm", quote: "ngnc", tvlUsd: 9_500, feeBps: 30, skewBps: 85, staleMinutes: 0 },
  { venue: "sdex", model: "orderbook", base: "usdc", quote: "ngnc", tvlUsd: 31_000, spreadBps: 120, skewBps: 0, staleMinutes: 3 },
  { venue: "soroswap", model: "constant-product", base: "usdc", quote: "ngnc", tvlUsd: 14_000, feeBps: 30, skewBps: -60, staleMinutes: 9 },

  { venue: "sdex", model: "orderbook", base: "usdc", quote: "arst", tvlUsd: 18_000, spreadBps: 180, skewBps: 0, staleMinutes: 51 },
  { venue: "aquarius", model: "constant-product", base: "usdc", quote: "arst", tvlUsd: 26_000, feeBps: 30, skewBps: 40, staleMinutes: 0 },
  { venue: "classic-pools", model: "constant-product", base: "xlm", quote: "arst", tvlUsd: 7_200, feeBps: 30, skewBps: -35, staleMinutes: 0 },
];

export function poolSpecId(spec: PoolSpec): string {
  return `fixture-${spec.venue}-${spec.base}-${spec.quote}${spec.model === "stable" ? "-stable" : ""}`;
}
