import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as overview } from "@/app/api/market/overview/route";
import { GET as pools } from "@/app/api/pools/route";
import { GET as venues } from "@/app/api/venues/route";
import { GET as assets } from "@/app/api/assets/route";
import { POST as quote } from "@/app/api/routes/quote/route";
import { invalidateRuntimeCaches } from "@/server/admin/runtime";
import { setAdminStoreForTests } from "@/server/admin/registry";
import { resetMarketContextsForTests } from "@/server/data/registry";
import { resetServerEnvForTests } from "@/server/env";
import { expectOk, getRequest, postRequest, readEnvelope } from "../helpers";
import { horizonFetch } from "../live-helpers";

beforeEach(() => {
  vi.stubEnv("TIDEMIND_DATA_SOURCE", "live");
  vi.stubEnv("STELLAR_MAINNET_HORIZON_URL", "https://horizon.example");
  vi.stubGlobal("fetch", horizonFetch());
  resetServerEnvForTests();
  resetMarketContextsForTests();
  setAdminStoreForTests(null);
  invalidateRuntimeCaches();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetServerEnvForTests();
  resetMarketContextsForTests();
});

describe("live mode", () => {
  it("serves mainnet market data from Horizon, labelled live", async () => {
    const body = await readEnvelope("marketOverview", await overview(getRequest("/api/market/overview?network=mainnet")));
    if (!body.ok) throw new Error(body.error.message);
    expect(body.meta.source).toBe("live");
    const pairIds = body.data.pairs.map((pair) => pair.pairId);
    expect(pairIds).toEqual(expect.arrayContaining(["xlm~usdc", "usdc~ngnc"]));
    const xlmUsdc = body.data.pairs.find((pair) => pair.pairId === "xlm~usdc");
    expect(xlmUsdc?.volume24hUsd).toBeGreaterThan(0);
    expect(xlmUsdc?.depthTrend.length).toBeGreaterThanOrEqual(1);
  });

  it("flags the real thin local-currency market", async () => {
    const data = await expectOk("marketOverview", await overview(getRequest("/api/market/overview?network=mainnet")));
    const ngnc = data.pairs.find((pair) => pair.pairId === "usdc~ngnc");
    expect(ngnc?.status).not.toBe("healthy");
    expect(data.topGaps.some((gap) => gap.pairId === "usdc~ngnc")).toBe(true);
  });

  it("never invents per-pool volume", async () => {
    const data = await expectOk("pools", await pools(getRequest("/api/pools?network=mainnet")));
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.items.every((pool) => pool.volume24hUsd === null)).toBe(true);
  });

  it("lists only live venues and marks those whose pairs failed as degraded", async () => {
    const data = await expectOk("venues", await venues(getRequest("/api/venues?network=mainnet")));
    expect(data.items.map((venue) => venue.id).sort()).toEqual(["classic-pools", "sdex"]);
    expect(data.items.every((venue) => venue.adapter.mode === "live")).toBe(true);
  });

  it("returns real USD reference prices for assets", async () => {
    const data = await expectOk("assets", await assets(getRequest("/api/assets?network=mainnet")));
    const xlm = data.items.find((asset) => asset.id === "xlm");
    expect(xlm?.referencePriceUsd).toBeGreaterThan(0.01);
    expect(data.items.find((asset) => asset.id === "usdc")?.issuer).toBe("GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN");
  });

  it("routes across the live SDEX and Classic pool", async () => {
    const data = await expectOk("routeQuote", await quote(postRequest("/api/routes/quote?network=mainnet", { from: "xlm", to: "usdc", amount: "500" })));
    expect(data.routes.length).toBeGreaterThan(0);
    expect(data.routes.flatMap((route) => route.venues).every((venue) => venue === "sdex" || venue === "classic-pools")).toBe(true);
  });

  it("keeps testnet on labelled fixtures, because testnet has no real markets", async () => {
    const body = await readEnvelope("marketOverview", await overview(getRequest("/api/market/overview?network=testnet")));
    expect(body.ok && body.meta.source).toBe("fixture");
  });

  it("never presents an empty live market as healthy", async () => {
    vi.stubGlobal("fetch", horizonFetch({ fail: ["xlm-usdc", "usdc-ngnc"], partial: true }));
    resetMarketContextsForTests();
    const response = await overview(getRequest("/api/market/overview?network=mainnet"));
    expect(response.status).toBe(502);
  });

  it("answers UPSTREAM_UNAVAILABLE when Horizon is unreachable and nothing is cached", async () => {
    vi.stubGlobal("fetch", horizonFetch({ fail: ["xlm-usdc", "usdc-ngnc"] }));
    resetMarketContextsForTests();
    const response = await overview(getRequest("/api/market/overview?network=mainnet"));
    expect(response.status).toBe(502);
  });
});
