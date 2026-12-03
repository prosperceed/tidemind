import { readFileSync } from "node:fs";

const DIR = new URL("./fixtures/horizon/", import.meta.url);

const PAIRS: Record<string, string> = {
  "native|USDC": "xlm-usdc",
  "USDC|NGNC": "usdc-ngnc",
};

function pairKey(params: URLSearchParams, a: string, b: string): string | undefined {
  const code = (prefix: string) => (params.get(`${prefix}_asset_type`) === "native" ? "native" : (params.get(`${prefix}_asset_code`) ?? ""));
  return PAIRS[`${code(a)}|${code(b)}`];
}

function poolKey(params: URLSearchParams): string | undefined {
  const [a = "", b = ""] = (params.get("reserves") ?? "").split(",").map((asset) => asset.split(":")[0] ?? "");
  return PAIRS[`${a}|${b}`];
}

/**
 * Fetch double that serves the recorded mainnet Horizon responses in
 * test/fixtures/horizon. `fail` lists pair keys that should error, to test
 * degraded and stale behavior; with `partial`, trade aggregations still
 * answer, which mimics a cold start where only some calls succeed.
 */
export function horizonFetch(
  options: {
    fail?: string[];
    calls?: string[];
    partial?: boolean;
    /** Answers other Horizon paths (accounts, fee stats, submissions) before the recorded files. */
    extra?: (url: URL, init: RequestInit | undefined) => Response | undefined;
  } = {},
): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    options.calls?.push(url.pathname);
    const extra = options.extra?.(url, init);
    if (extra) return extra;
    const key =
      url.pathname === "/order_book"
        ? pairKey(url.searchParams, "selling", "buying")
        : url.pathname === "/trade_aggregations"
          ? pairKey(url.searchParams, "base", "counter")
          : url.pathname === "/liquidity_pools"
            ? poolKey(url.searchParams)
            : undefined;
    if (!key) return new Response("{}", { status: 404 });
    const failsHere = options.fail?.includes(key) && !(options.partial && url.pathname === "/trade_aggregations");
    if (failsHere) return new Response("upstream down", { status: 503 });
    const file = `${url.pathname.slice(1)}.${key}.json`;
    return new Response(readFileSync(new URL(file, DIR), "utf8"), { headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

export const LIVE_TEST_PAIRS: [string, string][] = [
  ["xlm", "usdc"],
  ["usdc", "ngnc"],
];
