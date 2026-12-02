import type { Asset } from "@tidemind/schemas";

export type LiveAsset = Omit<Asset, "referencePriceUsd">;

/**
 * Mainnet assets Tidemind reads live. Each issuer was chosen as the issuer
 * with by far the most holders for its code, and confirmed through the
 * issuer account's home_domain and, for ARST and NGNC, the issuer's own
 * stellar.toml. Sources and dates are in docs/research.md.
 */
export const MAINNET_ASSETS: readonly LiveAsset[] = [
  { id: "xlm", code: "XLM", name: "Stellar Lumens", kind: "native", issuer: null, contractId: null, domain: "stellar.org", decimals: 7 },
  { id: "usdc", code: "USDC", name: "USD Coin", kind: "classic", issuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN", contractId: null, domain: "circle.com", decimals: 7 },
  { id: "eurc", code: "EURC", name: "Euro Coin", kind: "classic", issuer: "GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2", contractId: null, domain: "circle.com", decimals: 7 },
  { id: "aqua", code: "AQUA", name: "Aquarius", kind: "classic", issuer: "GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA", contractId: null, domain: "aqua.network", decimals: 7 },
  { id: "arst", code: "ARST", name: "Argentine peso token", kind: "classic", issuer: "GCSAZVWXZKWS4XS223M5F54H2B6XPIIXZZGP7KEAIU6YSL5HDRGCI3DG", contractId: null, domain: "latamex.com", decimals: 7 },
  { id: "ngnc", code: "NGNC", name: "NGN Coin", kind: "classic", issuer: "GASBV6W7GGED66MXEVC7YZHTWWYMSVYEY35USF2HJZBLABLYIFQGXZY6", contractId: null, domain: "ngnc.online", decimals: 7 },
];

/** Pairs tracked live, as base~quote. Base is the Horizon selling asset. */
export const MAINNET_PAIRS: readonly [string, string][] = [
  ["xlm", "usdc"],
  ["xlm", "eurc"],
  ["usdc", "eurc"],
  ["aqua", "xlm"],
  ["aqua", "usdc"],
  ["xlm", "arst"],
  ["usdc", "arst"],
  ["xlm", "ngnc"],
  ["usdc", "ngnc"],
];

export function liveAsset(id: string): LiveAsset {
  const asset = MAINNET_ASSETS.find((candidate) => candidate.id === id);
  if (!asset) throw new Error(`Unknown live asset: ${id}`);
  return asset;
}
