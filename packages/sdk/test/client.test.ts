import { describe, expect, it, vi } from "vitest";
import { createTidemindClient, TidemindApiError } from "../src";

const meta = { requestId: "req-1", generatedAt: "2026-12-01T00:00:00.000Z", source: "fixture", network: "testnet" };

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("createTidemindClient", () => {
  it("adds the network and query to GET requests and parses the envelope", async () => {
    const fetch = vi.fn(async () => jsonResponse({ ok: true, data: { items: [], total: 0 }, meta }));
    const client = createTidemindClient({ fetch, network: "mainnet" });
    const result = await client.call("pools", { query: { sort: "tvlUsd", order: "asc" } });
    expect(result.data.total).toBe(0);
    expect(fetch).toHaveBeenCalledWith("/api/pools?network=mainnet&sort=tvlUsd&order=asc", expect.objectContaining({ method: "GET" }));
  });

  it("sends JSON bodies for POST endpoints", async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse({ ok: false, error: { code: "NOT_FOUND", message: "Unknown asset", requestId: "r" } }, 404));
    const client = createTidemindClient({ fetch });
    await expect(client.call("routeQuote", { body: { from: "xlm", to: "doge", amount: "1" } })).rejects.toMatchObject({
      code: "NOT_FOUND",
      status: 404,
      requestId: "r",
    });
    const init = fetch.mock.calls[0]?.[1];
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toMatchObject({ from: "xlm", to: "doge" });
  });

  it("maps fetch failures to NETWORK_ERROR", async () => {
    const client = createTidemindClient({ fetch: async () => { throw new TypeError("fetch failed"); } });
    const error = await client.call("health").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(TidemindApiError);
    expect((error as TidemindApiError).code).toBe("NETWORK_ERROR");
    expect((error as TidemindApiError).isRetryable).toBe(true);
  });

  it("maps aborts to ABORTED", async () => {
    const client = createTidemindClient({ fetch: async () => { throw new DOMException("aborted", "AbortError"); } });
    await expect(client.call("health")).rejects.toMatchObject({ code: "ABORTED" });
  });

  it("rejects responses that break the contract", async () => {
    const client = createTidemindClient({ fetch: async () => jsonResponse({ ok: true, data: { status: "maybe" }, meta }) });
    await expect(client.call("health")).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("rejects non-JSON responses", async () => {
    const client = createTidemindClient({ fetch: async () => new Response("<html>", { status: 502 }) });
    await expect(client.call("health")).rejects.toMatchObject({ code: "INVALID_RESPONSE", status: 502 });
  });

  it("surfaces retry-after for rate limits", async () => {
    const client = createTidemindClient({
      fetch: async () => jsonResponse({ ok: false, error: { code: "RATE_LIMITED", message: "slow", requestId: "r", retryAfterSeconds: 7 } }, 429),
    });
    await expect(client.call("health")).rejects.toMatchObject({ code: "RATE_LIMITED", retryAfterSeconds: 7 });
  });
});
