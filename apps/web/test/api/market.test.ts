import { describe, expect, it } from "vitest";
import { GET as assets } from "@/app/api/assets/route";
import { GET as health } from "@/app/api/health/route";
import { GET as depth } from "@/app/api/market/depth/route";
import { GET as overview } from "@/app/api/market/overview/route";
import { GET as network } from "@/app/api/network/route";
import { GET as pools } from "@/app/api/pools/route";
import { GET as venues } from "@/app/api/venues/route";
import { expectOk, getRequest, readEnvelope } from "../helpers";

describe("GET /api/health", () => {
  it("reports fixture data and the mock provider when no key is set", async () => {
    const data = await expectOk("health", await health(getRequest("/api/health")));
    expect(data.dataSource).toBe("fixture");
    expect(data.ai.providers).toEqual(["mock"]);
  });
});

describe("GET /api/network", () => {
  it("returns the testnet passphrase and public endpoints", async () => {
    const data = await expectOk("network", await network(getRequest("/api/network?network=testnet")));
    expect(data.passphrase).toBe("Test SDF Network ; September 2015");
    expect(data.horizonUrl).toBe("https://horizon-testnet.stellar.org");
  });

  it("leaves mainnet endpoints null unless configured", async () => {
    const data = await expectOk("network", await network(getRequest("/api/network?network=mainnet")));
    expect(data.rpcUrl).toBeNull();
  });

  it("rejects an unknown network with a validation error", async () => {
    const response = await network(getRequest("/api/network?network=futurenet"));
    expect(response.status).toBe(422);
    const body = await readEnvelope("network", response);
    expect(body.ok).toBe(false);
  });
});

describe("GET /api/assets", () => {
  it("lists fixture assets with no invented issuers", async () => {
    const data = await expectOk("assets", await assets(getRequest("/api/assets")));
    expect(data.items.length).toBeGreaterThan(4);
    expect(data.items.every((asset) => asset.issuer === null)).toBe(true);
  });
});

describe("GET /api/venues", () => {
  it("returns every venue with its adapter mode", async () => {
    const data = await expectOk("venues", await venues(getRequest("/api/venues")));
    expect(data.items.map((venue) => venue.id)).toEqual(
      expect.arrayContaining(["sdex", "classic-pools", "soroswap", "aquarius", "phoenix", "comet"]),
    );
    expect(data.items.every((venue) => venue.adapter.mode === "fixture")).toBe(true);
  });
});

describe("GET /api/pools", () => {
  it("sorts by the requested key and order", async () => {
    const data = await expectOk("pools", await pools(getRequest("/api/pools?sort=spreadBps&order=asc")));
    const spreads = data.items.map((pool) => pool.spreadBps);
    expect(spreads).toEqual([...spreads].sort((a, b) => a - b));
  });

  it("filters by venue and search text", async () => {
    const data = await expectOk("pools", await pools(getRequest("/api/pools?venue=sdex&q=ngnc")));
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.items.every((pool) => pool.venueId === "sdex" && pool.pairId.includes("ngnc"))).toBe(true);
  });

  it("rejects an unknown sort key", async () => {
    const response = await pools(getRequest("/api/pools?sort=price"));
    expect(response.status).toBe(422);
  });
});

describe("GET /api/market/overview", () => {
  it("flags local-currency pairs as thin and lists gaps", async () => {
    const data = await expectOk("marketOverview", await overview(getRequest("/api/market/overview")));
    const ngnc = data.pairs.find((pair) => pair.pairId === "usdc~ngnc");
    expect(ngnc?.status).not.toBe("healthy");
    const xlmUsdc = data.pairs.find((pair) => pair.pairId === "xlm~usdc");
    expect(xlmUsdc?.status).toBe("healthy");
    expect(data.topGaps.length).toBeGreaterThan(0);
    expect(data.totals.trackedPairs).toBe(data.pairs.length);
  });
});

describe("GET /api/market/depth", () => {
  it("returns cumulative depth that grows away from mid", async () => {
    const data = await expectOk("marketDepth", await depth(getRequest("/api/market/depth?pair=xlm~usdc")));
    const asks = data.asks.map((level) => level.cumulativeUsd);
    expect(asks).toEqual([...asks].sort((a, b) => a - b));
    expect(data.byVenue.length).toBeGreaterThan(2);
  });

  it("returns NOT_FOUND for a pair with no pools", async () => {
    const response = await depth(getRequest("/api/market/depth?pair=eurc~ngnc"));
    expect(response.status).toBe(404);
    const body = await readEnvelope("marketDepth", response);
    expect(body.ok === false && body.error.code).toBe("NOT_FOUND");
  });
});
