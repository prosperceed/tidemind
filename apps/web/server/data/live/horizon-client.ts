import { z } from "zod";
import type { LiveAsset } from "./assets";

/** Decimal strings from Horizon, parsed to numbers for analytics. */
const Amount = z.string().regex(/^\d+(\.\d+)?$/).transform(Number);

const OrderBookSchema = z.object({
  bids: z.array(z.object({ price: Amount, amount: Amount })),
  asks: z.array(z.object({ price: Amount, amount: Amount })),
});

const LiquidityPoolsSchema = z.object({
  _embedded: z.object({
    records: z.array(
      z.object({
        id: z.string().regex(/^[0-9a-f]{64}$/),
        fee_bp: z.number().int().nonnegative(),
        type: z.string(),
        reserves: z.array(z.object({ asset: z.string(), amount: Amount })).length(2),
        last_modified_time: z.string(),
      }),
    ),
  }),
});

const TradeAggregationsSchema = z.object({
  _embedded: z.object({
    records: z.array(z.object({ timestamp: z.union([z.string(), z.number()]), base_volume: Amount, counter_volume: Amount, trade_count: z.union([z.string(), z.number()]) })),
  }),
});

const AccountSchema = z.object({
  balances: z.array(
    z.object({
      asset_type: z.string(),
      asset_code: z.string().optional(),
      asset_issuer: z.string().optional(),
      liquidity_pool_id: z.string().optional(),
      balance: z.string(),
    }),
  ),
});

const AccountDetailsSchema = z.object({
  id: z.string(),
  sequence: z.string().regex(/^\d+$/),
  subentry_count: z.number().int().nonnegative(),
  num_sponsoring: z.number().int().nonnegative().default(0),
  num_sponsored: z.number().int().nonnegative().default(0),
  balances: z.array(
    z.object({
      asset_type: z.string(),
      asset_code: z.string().optional(),
      asset_issuer: z.string().optional(),
      liquidity_pool_id: z.string().optional(),
      balance: z.string(),
      limit: z.string().optional(),
      buying_liabilities: z.string().optional(),
      selling_liabilities: z.string().optional(),
    }),
  ),
});

const FeeStatsSchema = z.object({
  last_ledger_base_fee: z.string().regex(/^\d+$/),
  fee_charged: z.object({ p70: z.string().regex(/^\d+$/) }),
});

const SubmitSuccessSchema = z.object({
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  ledger: z.number().int().positive(),
  successful: z.boolean(),
});

const SubmitProblemSchema = z.object({
  title: z.string().optional(),
  extras: z
    .object({
      result_codes: z.object({ transaction: z.string(), operations: z.array(z.string()).optional() }).optional(),
    })
    .optional(),
});

export type AccountDetails = z.infer<typeof AccountDetailsSchema>;
export type SubmitOutcome =
  | { ok: true; hash: string; ledger: number }
  | { ok: false; status: number | null; transaction: string | null; operations: string[] };

export type OrderBook = { bids: { price: number; amount: number }[]; asks: { price: number; amount: number }[] };
export type HorizonPool = z.infer<typeof LiquidityPoolsSchema>["_embedded"]["records"][number];
export type HorizonBalance = z.infer<typeof AccountSchema>["balances"][number];

export class HorizonError extends Error {
  readonly status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "HorizonError";
    this.status = status;
  }
}

/** Canonical Horizon asset string: "native" or "CODE:ISSUER". */
export function canonicalAsset(asset: LiveAsset): string {
  return asset.issuer ? `${asset.code}:${asset.issuer}` : "native";
}

function assetParams(prefix: string, asset: LiveAsset): Record<string, string> {
  if (!asset.issuer) return { [`${prefix}_asset_type`]: "native" };
  return {
    [`${prefix}_asset_type`]: asset.code.length <= 4 ? "credit_alphanum4" : "credit_alphanum12",
    [`${prefix}_asset_code`]: asset.code,
    [`${prefix}_asset_issuer`]: asset.issuer,
  };
}

/** Identifies the project, never the user. Some public Horizon hosts reject generic client agents. */
const USER_AGENT = "tidemind (+https://github.com/prosperceed/tidemind)";

export type HorizonClientOptions = {
  baseUrl: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
};

/**
 * Minimal Horizon client. Only the endpoints Tidemind uses, every
 * response validated, every call bounded by a timeout. See docs/research.md
 * for the parameter names, which were confirmed against live Horizon.
 */
export function createHorizonClient(options: HorizonClientOptions) {
  // Reads plus one write: submitting a transaction the user signed in their own wallet.
  const baseUrl = options.baseUrl.replace(/\/$/, "");
  const doFetch = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? 12_000;

  async function get<T>(path: string, params: Record<string, string>, schema: z.ZodType<T>, signal?: AbortSignal): Promise<T> {
    const url = `${baseUrl}${path}?${new URLSearchParams(params)}`;
    const timeout = AbortSignal.timeout(timeoutMs);
    let response: Response;
    try {
      response = await doFetch(url, {
        headers: { accept: "application/json", "user-agent": USER_AGENT },
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch {
      throw new HorizonError(timeout.aborted ? `Horizon timed out on ${path}` : `Could not reach Horizon for ${path}`);
    }
    if (!response.ok) throw new HorizonError(`Horizon returned HTTP ${response.status} for ${path}`, response.status);
    const parsed = schema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new HorizonError(`Unexpected Horizon response for ${path}`);
    return parsed.data;
  }

  return {
    baseUrl,

    /**
     * Order book with `base` as the selling asset. Horizon reports price as
     * counter per base on both sides, but `amount` in the asset each offer
     * sells: counter for bids, base for asks (verified against mirrored books).
     */
    orderBook(base: LiveAsset, counter: LiveAsset, signal?: AbortSignal): Promise<OrderBook> {
      return get("/order_book", { ...assetParams("selling", base), ...assetParams("buying", counter), limit: "200" }, OrderBookSchema, signal);
    },

    async liquidityPools(a: LiveAsset, b: LiveAsset, signal?: AbortSignal): Promise<HorizonPool[]> {
      const body = await get("/liquidity_pools", { reserves: `${canonicalAsset(a)},${canonicalAsset(b)}`, limit: "10" }, LiquidityPoolsSchema, signal);
      return body._embedded.records;
    },

    /** Hourly trade buckets for the last 24 hours. Volumes cover SDEX and Classic pool trades for the pair. */
    async volume24h(base: LiveAsset, counter: LiveAsset, now: number, signal?: AbortSignal): Promise<{ base: number; counter: number; trades: number }> {
      const body = await get(
        "/trade_aggregations",
        {
          ...assetParams("base", base),
          ...assetParams("counter", counter),
          resolution: "3600000",
          start_time: String(now - 24 * 3_600_000),
          end_time: String(now),
          limit: "24",
        },
        TradeAggregationsSchema,
        signal,
      );
      return body._embedded.records.reduce(
        (sum, bucket) => ({ base: sum.base + bucket.base_volume, counter: sum.counter + bucket.counter_volume, trades: sum.trades + Number(bucket.trade_count) }),
        { base: 0, counter: 0, trades: 0 },
      );
    },

    /** Sequence, reserves and balances with limits and liabilities. Null when the account does not exist. */
    async account(accountId: string, signal?: AbortSignal): Promise<AccountDetails | null> {
      try {
        return await get(`/accounts/${accountId}`, {}, AccountDetailsSchema, signal);
      } catch (error) {
        if (error instanceof HorizonError && error.status === 404) return null;
        throw error;
      }
    },

    /** Recent fee levels, in stroops per operation. */
    async feeStats(signal?: AbortSignal): Promise<{ baseFee: number; p70: number }> {
      const body = await get("/fee_stats", {}, FeeStatsSchema, signal);
      return { baseFee: Number(body.last_ledger_base_fee), p70: Number(body.fee_charged.p70) };
    },

    /**
     * Submits a signed transaction envelope. Waits for the ledger, so the
     * timeout is longer than reads. Failures come back with Horizon's result
     * codes instead of throwing; only an unreachable Horizon throws.
     */
    async submitTransaction(envelopeXdr: string, signal?: AbortSignal): Promise<SubmitOutcome> {
      const timeout = AbortSignal.timeout(Math.max(timeoutMs, 60_000));
      let response: Response;
      try {
        response = await doFetch(`${baseUrl}/transactions`, {
          method: "POST",
          headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded", "user-agent": USER_AGENT },
          body: new URLSearchParams({ tx: envelopeXdr }).toString(),
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
      } catch {
        throw new HorizonError(timeout.aborted ? "Horizon timed out on /transactions" : "Could not reach Horizon for /transactions");
      }
      const json: unknown = await response.json().catch(() => null);
      if (response.ok) {
        const parsed = SubmitSuccessSchema.safeParse(json);
        if (parsed.success && parsed.data.successful) return { ok: true, hash: parsed.data.hash, ledger: parsed.data.ledger };
      }
      const problem = SubmitProblemSchema.safeParse(json);
      const codes = problem.success ? problem.data.extras?.result_codes : undefined;
      return { ok: false, status: response.status, transaction: codes?.transaction ?? null, operations: codes?.operations ?? [] };
    },

    async balances(accountId: string, signal?: AbortSignal): Promise<HorizonBalance[] | null> {
      try {
        return (await get(`/accounts/${accountId}`, {}, AccountSchema, signal)).balances;
      } catch (error) {
        if (error instanceof HorizonError && error.status === 404) return null;
        throw error;
      }
    },
  };
}

export type HorizonClient = ReturnType<typeof createHorizonClient>;
