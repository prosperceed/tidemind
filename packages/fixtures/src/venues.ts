import type { PoolModel, VenueKind, VenueStatus } from "@tidemind/schemas";

export type VenueInfo = {
  id: string;
  name: string;
  kind: VenueKind;
  models: PoolModel[];
  docsUrl: string;
};

export const VENUE_INFO = {
  sdex: {
    id: "sdex",
    name: "SDEX orderbook",
    kind: "sdex",
    models: ["orderbook"],
    docsUrl: "https://developers.stellar.org/docs/learn/fundamentals/liquidity-on-stellar-sdex-liquidity-pools",
  },
  "classic-pools": {
    id: "classic-pools",
    name: "Classic liquidity pools",
    kind: "classic-pool",
    models: ["constant-product"],
    docsUrl: "https://developers.stellar.org/docs/learn/fundamentals/liquidity-on-stellar-sdex-liquidity-pools",
  },
  soroswap: {
    id: "soroswap",
    name: "Soroswap",
    kind: "soroban-amm",
    models: ["constant-product"],
    docsUrl: "https://docs.soroswap.finance/",
  },
  aquarius: {
    id: "aquarius",
    name: "Aquarius",
    kind: "soroban-amm",
    models: ["constant-product", "stable"],
    docsUrl: "https://docs.aqua.network/",
  },
  phoenix: {
    id: "phoenix",
    name: "Phoenix",
    kind: "soroban-amm",
    models: ["constant-product", "stable"],
    docsUrl: "https://github.com/Phoenix-Protocol-Group/phoenix-contracts",
  },
  comet: {
    id: "comet",
    name: "Comet",
    kind: "soroban-amm",
    models: ["weighted"],
    docsUrl: "https://github.com/CometDEX/comet-contracts-v1",
  },
} as const satisfies Record<string, VenueInfo>;

export type FixtureVenueId = keyof typeof VENUE_INFO;

/** Simulated adapter health, so degraded and offline states can be seen in the UI. */
export const FIXTURE_VENUE_STATUS: Record<FixtureVenueId, VenueStatus> = {
  sdex: "active",
  "classic-pools": "active",
  soroswap: "active",
  aquarius: "active",
  phoenix: "degraded",
  comet: "active",
};
