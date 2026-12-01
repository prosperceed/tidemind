import "server-only";
import { getVenueOverrides, statusOverrides } from "./admin/runtime";
import { getMarketContext } from "./data/registry";
import { loadSnapshot, type MarketSnapshot } from "./data/snapshot";

export async function currentSnapshot(signal?: AbortSignal): Promise<MarketSnapshot> {
  const overrides = statusOverrides(await getVenueOverrides());
  return loadSnapshot(getMarketContext(), new Date(), signal, overrides);
}
