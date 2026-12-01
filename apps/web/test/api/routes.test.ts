import { describe, expect, it } from "vitest";
import { POST as quote } from "@/app/api/routes/quote/route";
import { expectOk, postRequest, readEnvelope } from "../helpers";

const quoteRequest = (body: unknown) => quote(postRequest("/api/routes/quote", body));

describe("POST /api/routes/quote", () => {
  it("ranks routes by output and marks the best", async () => {
    const data = await expectOk("routeQuote", await quoteRequest({ from: "xlm", to: "usdc", amount: "250000" }));
    expect(data.routes.length).toBeGreaterThan(1);
    expect(data.bestRouteId).toBe(data.routes[0]?.id);
    const outs = data.routes.map((route) => Number(route.amountOut));
    expect(outs).toEqual([...outs].sort((a, b) => b - a));
    expect(data.routes[0]?.shortfallBps).toBe(0);
  });

  it("splits a large order across venues when that pays more", async () => {
    const data = await expectOk("routeQuote", await quoteRequest({ from: "xlm", to: "usdc", amount: "4000000" }));
    expect(data.routes[0]?.isSplit).toBe(true);
    const shares = data.routes[0]?.legs.reduce((sum, leg) => sum + leg.share, 0) ?? 0;
    expect(shares).toBeCloseTo(1, 3);
  });

  it("grows price impact with size", async () => {
    const small = await expectOk("routeQuote", await quoteRequest({ from: "usdc", to: "ngnc", amount: "50" }));
    const large = await expectOk("routeQuote", await quoteRequest({ from: "usdc", to: "ngnc", amount: "5000" }));
    expect(large.routes[0]!.priceImpactBps).toBeGreaterThan(small.routes[0]!.priceImpactBps);
  });

  it("finds multi-hop routes for pairs with no direct pool", async () => {
    const data = await expectOk("routeQuote", await quoteRequest({ from: "eurc", to: "ngnc", amount: "100" }));
    expect(data.routes[0]?.hopCount).toBeGreaterThan(1);
  });

  it("respects the venue filter", async () => {
    const data = await expectOk("routeQuote", await quoteRequest({ from: "xlm", to: "usdc", amount: "1000", venues: ["sdex"] }));
    expect(data.routes.every((route) => route.venues.every((venue) => venue === "sdex"))).toBe(true);
  });

  it("returns an empty route list when no path exists", async () => {
    const data = await expectOk("routeQuote", await quoteRequest({ from: "eurc", to: "ngnc", amount: "100", venues: ["comet"] }));
    expect(data.routes).toEqual([]);
    expect(data.bestRouteId).toBeNull();
  });

  it("rejects identical assets", async () => {
    const response = await quoteRequest({ from: "xlm", to: "xlm", amount: "1" });
    expect(response.status).toBe(422);
    const body = await readEnvelope("routeQuote", response);
    expect(body.ok === false && body.error.details?.[0]?.path).toBe("to");
  });

  it("rejects amounts with more than 7 decimals", async () => {
    const response = await quoteRequest({ from: "xlm", to: "usdc", amount: "1.123456789" });
    expect(response.status).toBe(422);
  });

  it("returns NOT_FOUND for unknown assets", async () => {
    const response = await quoteRequest({ from: "xlm", to: "doge", amount: "1" });
    expect(response.status).toBe(404);
  });

  it("returns BAD_REQUEST for malformed JSON", async () => {
    const response = await quote(postRequest("/api/routes/quote", "{not json"));
    expect(response.status).toBe(400);
  });
});
