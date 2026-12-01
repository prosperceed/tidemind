import "server-only";
import { getMarketContext } from "./data/registry";
import { loadSnapshot, type MarketSnapshot } from "./data/snapshot";

export async function currentSnapshot(signal?: AbortSignal): Promise<MarketSnapshot> {
  return loadSnapshot(getMarketContext(), new Date(), signal);
}
