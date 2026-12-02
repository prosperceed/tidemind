import { z } from "zod";

const AccountSchema = z.object({
  balances: z.array(
    z.object({
      asset_type: z.string(),
      asset_code: z.string().optional(),
      asset_issuer: z.string().optional(),
      liquidity_pool_id: z.string().optional(),
      balance: z.string().regex(/^\d+(\.\d+)?$/),
    }),
  ),
});

export type WalletBalance = { code: string; issuer: string | null; amount: number; kind: "native" | "asset" | "pool-share" };

/**
 * Reads balances for a public key straight from the network's Horizon, in the
 * browser. The key goes only to Horizon, which already serves all chain data
 * publicly; it is never sent to the Tidemind API or to any model provider.
 * Returns null when the account does not exist on that network (unfunded).
 */
export async function fetchBalances(horizonUrl: string, accountId: string, signal?: AbortSignal): Promise<WalletBalance[] | null> {
  const response = await fetch(`${horizonUrl.replace(/\/$/, "")}/accounts/${encodeURIComponent(accountId)}`, {
    headers: { accept: "application/json" },
    signal,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Horizon returned HTTP ${response.status}`);
  const { balances } = AccountSchema.parse(await response.json());
  return balances
    .map((entry): WalletBalance => {
      if (entry.asset_type === "native") return { code: "XLM", issuer: null, amount: Number(entry.balance), kind: "native" };
      if (entry.asset_type === "liquidity_pool_shares") {
        return { code: "Pool share", issuer: entry.liquidity_pool_id ?? null, amount: Number(entry.balance), kind: "pool-share" };
      }
      return { code: entry.asset_code ?? "?", issuer: entry.asset_issuer ?? null, amount: Number(entry.balance), kind: "asset" };
    })
    .sort((a, b) => (a.kind === "native" ? -1 : b.kind === "native" ? 1 : b.amount - a.amount));
}
