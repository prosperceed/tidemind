import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HorizonClassicPoolAdapter, HorizonSdexAdapter } from "@/server/data/live/adapters";
import { liveAsset } from "@/server/data/live/assets";
import { DepthHistory } from "@/server/data/live/depth-history";
import { createHorizonClient } from "@/server/data/live/horizon-client";
import { LiveMarket } from "@/server/data/live/market";
import { HorizonPriceSource } from "@/server/data/live/prices";
import { HorizonVolumeSource } from "@/server/data/live/volumes";
import { quotePool } from "@/server/data/pricing/pool";
import { LIVE_TEST_PAIRS, horizonFetch } from "../live-helpers";

const NOW = new Date("2026-12-02T12:00:00.000Z");
const ctx = { now: NOW };
const recorded = (file: string) => JSON.parse(readFileSync(new URL(`../fixtures/horizon/${file}`, import.meta.url), "utf8"));

function setup(options: { fail?: string[]; calls?: string[] } = {}, now = () => NOW.getTime()) {
  const client = createHorizonClient({ baseUrl: "https://horizon.example", fetch: horizonFetch(options) });
  const market = new LiveMarket(client, LIVE_TEST_PAIRS, now);
  const prices = new HorizonPriceSource(market);
  return { market, prices, sdex: new HorizonSdexAdapter(market, prices), pools: new HorizonClassicPoolAdapter(market, prices) };
}

describe("Horizon client", () => {
  it("parses a recorded order book into numbers", async () => {
    const client = createHorizonClient({ baseUrl: "https://horizon.example", fetch: horizonFetch() });
    const book = await client.orderBook(liveAsset("xlm"), liveAsset("usdc"));
    expect(book.bids.length).toBe(20);
    expect(typeof book.bids[0]?.price).toBe("number");
    expect(book.bids[0]!.price).toBeLessThan(book.asks[0]!.price);
  });

  it("raises a typed error on upstream failure", async () => {
    const client = createHorizonClient({ baseUrl: "https://horizon.example", fetch: horizonFetch({ fail: ["xlm-usdc"] }) });
    await expect(client.orderBook(liveAsset("xlm"), liveAsset("usdc"))).rejects.toMatchObject({ name: "HorizonError", status: 503 });
  });
});

describe("live SDEX adapter", () => {
  it("converts bid amounts from counter to base units", async () => {
    const { sdex } = setup();
    const [pool] = (await sdex.listPools(ctx)).filter((candidate) => candidate.base === "xlm");
    const raw = recorded("order_book.xlm-usdc.json");
    if (pool?.model !== "orderbook") throw new Error("expected an orderbook pool");
    const firstBid = raw.bids[0];
    expect(pool.bids[0]?.amount).toBeCloseTo(Number(firstBid.amount) / Number(firstBid.price), 6);
    expect(pool.asks[0]?.amount).toBeCloseTo(Number(raw.asks[0].amount), 6);
    expect(pool.tvlUsd).toBeGreaterThan(0);
  });

  it("prices a sell through real book levels", async () => {
    const { sdex } = setup();
    const pool = (await sdex.listPools(ctx)).find((candidate) => candidate.base === "xlm");
    if (!pool) throw new Error("no pool");
    const result = quotePool(pool, "xlm", 100);
    const bestBid = recorded("order_book.xlm-usdc.json").bids[0].price;
    expect(result.amountOut).toBeGreaterThan(0);
    expect(result.amountOut / 100).toBeLessThanOrEqual(Number(bestBid) + 1e-9);
  });

  it("reports degraded when some pairs fail and offline when all do", async () => {
    expect(await setup({ fail: ["usdc-ngnc"] }).sdex.status()).toBe("degraded");
    expect(await setup({ fail: ["usdc-ngnc", "xlm-usdc"] }).sdex.status()).toBe("offline");
    expect(await setup().sdex.status()).toBe("active");
  });
});

describe("live Classic pool adapter", () => {
  it("maps reserves by asset, not by position", async () => {
    const { pools } = setup();
    const list = await pools.listPools(ctx);
    const xlmUsdc = list.find((pool) => pool.base === "xlm");
    const raw = recorded("liquidity_pools.xlm-usdc.json")._embedded.records[0];
    const native = raw.reserves.find((reserve: { asset: string }) => reserve.asset === "native").amount;
    if (xlmUsdc?.model !== "constant-product") throw new Error("expected a constant product pool");
    expect(xlmUsdc.reserves.base).toBeCloseTo(Number(native), 4);
    expect(xlmUsdc.feeBps).toBe(raw.fee_bp);
    expect(xlmUsdc.id).toMatch(/^classic-[0-9a-f]{16}$/);
  });
});

describe("live prices and volume", () => {
  it("anchors USDC at $1 and prices XLM from the tight XLM/USDC book", async () => {
    const { prices } = setup();
    const usd = await prices.getUsdPrices(["usdc", "xlm", "ngnc"], ctx);
    const book = recorded("order_book.xlm-usdc.json");
    const mid = (Number(book.bids[0].price) + Number(book.asks[0].price)) / 2;
    expect(usd.get("usdc")).toBe(1);
    expect(usd.get("xlm")).toBeCloseTo(mid, 8);
  });

  it("falls back to the pool price when the book spread is too wide", async () => {
    const { prices } = setup();
    const usd = await prices.getUsdPrices(["ngnc"], ctx);
    const raw = recorded("liquidity_pools.usdc-ngnc.json")._embedded.records[0];
    const amount = (prefix: string) => Number(raw.reserves.find((reserve: { asset: string }) => reserve.asset.startsWith(prefix)).amount);
    expect(usd.get("ngnc")).toBeCloseTo(amount("USDC") / amount("NGNC"), 8);
  });

  it("sums 24h counter volume into USD per pair", async () => {
    const { market, prices } = setup();
    const volumes = await new HorizonVolumeSource(market, prices).getPairVolumesUsd(ctx);
    const buckets = recorded("trade_aggregations.xlm-usdc.json")._embedded.records;
    const counter = buckets.reduce((sum: number, bucket: { counter_volume: string }) => sum + Number(bucket.counter_volume), 0);
    expect(volumes.get("xlm~usdc")).toBeCloseTo(counter, 4);
  });
});

describe("live market cache", () => {
  it("reuses fresh responses and serves stale data when Horizon fails", async () => {
    const calls: string[] = [];
    let now = NOW.getTime();
    const fail: string[] = [];
    const client = createHorizonClient({ baseUrl: "https://horizon.example", fetch: horizonFetch({ calls, fail }) });
    const market = new LiveMarket(client, LIVE_TEST_PAIRS, () => now);
    const pair = market.pairs[0]!;

    await market.orderBook(pair);
    await market.orderBook(pair);
    expect(calls.filter((path) => path === "/order_book")).toHaveLength(1);

    now += 60_000;
    fail.push("xlm-usdc");
    const stale = await market.orderBook(pair);
    expect(stale.stale).toBe(true);

    now += 30 * 60_000;
    await expect(market.orderBook(pair)).rejects.toThrow();
  });
});

describe("DepthHistory", () => {
  it("keeps at most one sample per five minutes", () => {
    const history = new DepthHistory();
    history.record("xlm~usdc", 100, 0);
    history.record("xlm~usdc", 110, 60_000);
    history.record("xlm~usdc", 120, 5 * 60_000);
    expect(history.series("xlm~usdc").map((sample) => sample.depthUsd)).toEqual([110, 120]);
  });
});
