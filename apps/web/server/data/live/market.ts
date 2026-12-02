import { pairId } from "@tidemind/schemas";
import { liveAsset, MAINNET_PAIRS, type LiveAsset } from "./assets";
import type { HorizonClient, HorizonPool, OrderBook } from "./horizon-client";

type Entry<T> = { value: T; fetchedAt: number };
export type Fetched<T> = { value: T; fetchedAt: Date; stale: boolean };

const BOOK_TTL_MS = 20_000;
const POOL_TTL_MS = 30_000;
const VOLUME_TTL_MS = 5 * 60_000;
/** Serve the last good value this long after Horizon starts failing, flagged as stale. */
const MAX_STALE_MS = 15 * 60_000;

export type LivePair = { id: string; base: LiveAsset; quote: LiveAsset };

/**
 * Shared, cached view of live Horizon data. Adapters, the price source and
 * the volume source all read through it, so one dashboard load costs at most
 * one request per pair per endpoint, and repeat loads within the TTL cost none.
 * When Horizon fails it serves the last good value, marked stale, so the
 * stale-quotes detector can flag it.
 */
export class LiveMarket {
  readonly pairs: LivePair[];
  private readonly entries = new Map<string, Entry<unknown>>();
  private readonly inFlight = new Map<string, Promise<unknown>>();

  constructor(
    readonly client: HorizonClient,
    pairs: readonly [string, string][] = MAINNET_PAIRS,
    private readonly now: () => number = Date.now,
  ) {
    this.pairs = pairs.map(([base, quote]) => ({ id: pairId(base, quote), base: liveAsset(base), quote: liveAsset(quote) }));
  }

  private async cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<Fetched<T>> {
    const now = this.now();
    const entry = this.entries.get(key) as Entry<T> | undefined;
    if (entry && now - entry.fetchedAt < ttlMs) return { value: entry.value, fetchedAt: new Date(entry.fetchedAt), stale: false };

    let pending = this.inFlight.get(key) as Promise<T> | undefined;
    if (!pending) {
      pending = load().finally(() => this.inFlight.delete(key));
      this.inFlight.set(key, pending);
    }
    try {
      const value = await pending;
      const fetchedAt = this.now();
      this.entries.set(key, { value, fetchedAt });
      return { value, fetchedAt: new Date(fetchedAt), stale: false };
    } catch (error) {
      if (entry && now - entry.fetchedAt < MAX_STALE_MS) return { value: entry.value, fetchedAt: new Date(entry.fetchedAt), stale: true };
      throw error;
    }
  }

  orderBook(pair: LivePair): Promise<Fetched<OrderBook>> {
    return this.cached(`book:${pair.id}`, BOOK_TTL_MS, () => this.client.orderBook(pair.base, pair.quote));
  }

  liquidityPools(pair: LivePair): Promise<Fetched<HorizonPool[]>> {
    return this.cached(`pools:${pair.id}`, POOL_TTL_MS, () => this.client.liquidityPools(pair.base, pair.quote));
  }

  volume(pair: LivePair): Promise<Fetched<{ base: number; counter: number; trades: number }>> {
    return this.cached(`volume:${pair.id}`, VOLUME_TTL_MS, () => this.client.volume24h(pair.base, pair.quote, this.now()));
  }

  /** Results for every pair, keeping failures as errors instead of rejecting the whole load. */
  async forAllPairs<T>(load: (pair: LivePair) => Promise<Fetched<T>>): Promise<{ pair: LivePair; result: Fetched<T> | Error }[]> {
    const settled = await Promise.allSettled(this.pairs.map((pair) => load(pair)));
    return settled.map((outcome, index) => ({
      pair: this.pairs[index] as LivePair,
      result: outcome.status === "fulfilled" ? outcome.value : outcome.reason instanceof Error ? outcome.reason : new Error(String(outcome.reason)),
    }));
  }
}
