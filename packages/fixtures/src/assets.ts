import type { Asset } from "@tidemind/schemas";

/**
 * Fixture assets. Codes match well-known Stellar assets so the UI reads
 * naturally, but issuers and contract IDs are deliberately null and prices
 * are illustrative. None of this is market data.
 */
export const FIXTURE_ASSETS: readonly Asset[] = [
  { id: "xlm", code: "XLM", name: "Stellar Lumens", kind: "native", issuer: null, contractId: null, domain: "stellar.org", decimals: 7, referencePriceUsd: 0.25 },
  { id: "usdc", code: "USDC", name: "USD Coin", kind: "classic", issuer: null, contractId: null, domain: null, decimals: 7, referencePriceUsd: 1 },
  { id: "eurc", code: "EURC", name: "Euro Coin", kind: "classic", issuer: null, contractId: null, domain: null, decimals: 7, referencePriceUsd: 1.08 },
  { id: "aqua", code: "AQUA", name: "Aquarius", kind: "classic", issuer: null, contractId: null, domain: null, decimals: 7, referencePriceUsd: 0.0011 },
  { id: "blnd", code: "BLND", name: "Blend", kind: "soroban", issuer: null, contractId: null, domain: null, decimals: 7, referencePriceUsd: 0.06 },
  { id: "ngnc", code: "NGNC", name: "Naira stable token", kind: "classic", issuer: null, contractId: null, domain: null, decimals: 7, referencePriceUsd: 0.00065 },
  { id: "arst", code: "ARST", name: "Argentine peso token", kind: "classic", issuer: null, contractId: null, domain: null, decimals: 7, referencePriceUsd: 0.00085 },
];

export function fixtureAsset(id: string): Asset {
  const asset = FIXTURE_ASSETS.find((candidate) => candidate.id === id);
  if (!asset) throw new Error(`Unknown fixture asset: ${id}`);
  return asset;
}
