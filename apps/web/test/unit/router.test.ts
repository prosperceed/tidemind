import { describe, expect, it } from "vitest";
import { createFixtureMarketContext } from "@/server/data/registry";
import { enumeratePaths, quoteRoutes } from "@/server/data/router/fixture-router";
import { loadSnapshot } from "@/server/data/snapshot";

const NOW = new Date("2026-12-01T12:00:00.000Z");

async function snapshot() {
  return loadSnapshot(createFixtureMarketContext(), NOW);
}

describe("enumeratePaths", () => {
  it("finds direct and multi-hop paths without revisiting assets", async () => {
    const { pools } = await snapshot();
    const paths = enumeratePaths(pools, "eurc", "ngnc", 3);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      const assets = [path[0]?.assetIn, ...path.map((step) => step.assetOut)];
      expect(new Set(assets).size).toBe(assets.length);
      expect(assets.at(-1)).toBe("ngnc");
    }
  });

  it("respects the hop limit", async () => {
    const { pools } = await snapshot();
    expect(enumeratePaths(pools, "eurc", "ngnc", 1)).toEqual([]);
  });
});

describe("quoteRoutes", () => {
  it("is deterministic for the same snapshot", async () => {
    const snap = await snapshot();
    const request = { from: "usdc", to: "ngnc", amount: "2500", mode: "strict-send" as const, maxHops: 3, slippageBps: 50 };
    expect(quoteRoutes(snap, request)).toEqual(quoteRoutes(snap, request));
  });

  it("computes minimum received from slippage", async () => {
    const snap = await snapshot();
    const quote = quoteRoutes(snap, { from: "xlm", to: "usdc", amount: "1000", mode: "strict-send", maxHops: 3, slippageBps: 100 });
    const best = quote.routes[0];
    expect(Number(best?.minAmountOut)).toBeCloseTo(Number(best?.amountOut) * 0.99, 4);
  });

  it("flags stale venues on routes that use them", async () => {
    const snap = await snapshot();
    const quote = quoteRoutes(snap, { from: "usdc", to: "eurc", amount: "1000", mode: "strict-send", maxHops: 1, slippageBps: 50, venues: ["phoenix"] });
    expect(quote.routes[0]?.warnings).toContain("stale-data");
  });
});
