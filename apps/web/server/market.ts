import "server-only";
import type { Network } from "@tidemind/schemas";
import { getVenueOverrides, statusOverrides } from "./admin/runtime";
import { HorizonError } from "./data/live/horizon-client";
import { getMarketContext } from "./data/registry";
import { loadSnapshot, type MarketSnapshot } from "./data/snapshot";
import { ApiFailure } from "./http/errors";

/**
 * Fills the live market cache in the background at server start, so the first
 * visitor does not wait on cold Horizon requests. Failures are only logged.
 */
export function warmLiveMarket(): void {
  const context = getMarketContext("mainnet");
  if (context.source !== "live") return;
  void loadSnapshot(context, new Date()).catch((error: unknown) =>
    console.warn("[tidemind] live market warm-up failed; requests will retry", error instanceof Error ? error.message : ""),
  );
}

/** One market snapshot per request for the requested network, with admin overrides applied. */
export async function currentSnapshot(network: Network, signal?: AbortSignal): Promise<MarketSnapshot> {
  const overrides = statusOverrides(await getVenueOverrides());
  try {
    const snapshot = await loadSnapshot(getMarketContext(network), new Date(), signal, overrides);
    if (snapshot.context.source === "live" && snapshot.pools.length === 0) {
      throw new ApiFailure("UPSTREAM_UNAVAILABLE", "No live market data could be loaded from Stellar right now. Try again shortly.");
    }
    return snapshot;
  } catch (error) {
    if (error instanceof HorizonError) throw new ApiFailure("UPSTREAM_UNAVAILABLE", "Stellar market data is temporarily unavailable. Try again shortly.");
    throw error;
  }
}
