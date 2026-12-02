import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBalances } from "@/lib/wallet/balances";

const KEY = `G${"A".repeat(55)}`;

afterEach(() => vi.unstubAllGlobals());

describe("fetchBalances", () => {
  it("reads balances from Horizon, XLM first", async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({
        balances: [
          { asset_type: "credit_alphanum4", asset_code: "USDC", asset_issuer: KEY, balance: "12.5000000" },
          { asset_type: "native", balance: "100.0000000" },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const balances = await fetchBalances("https://horizon.example/", KEY);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`https://horizon.example/accounts/${KEY}`);
    expect(balances?.map((balance) => balance.code)).toEqual(["XLM", "USDC"]);
    expect(balances?.[1]?.amount).toBe(12.5);
  });

  it("returns null for an unfunded account", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 404 }));
    expect(await fetchBalances("https://horizon.example", KEY)).toBeNull();
  });

  it("throws on other Horizon errors", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 503 }));
    await expect(fetchBalances("https://horizon.example", KEY)).rejects.toThrow();
  });
});
