# Extending Tidemind

Tidemind is built around a few small interfaces. Each has working implementations and tests, so you can copy one and change what differs.

## Venue adapters

Interface: `VenueAdapter` in `apps/web/server/data/types.ts`.

```ts
interface VenueAdapter {
  readonly id: string;              // "aquarius-fixture", "aquarius-rpc"
  readonly mode: "fixture" | "live";
  readonly venue: VenueInfo;        // id, name, kind, models, docsUrl
  status(ctx): Promise<"active" | "degraded" | "offline">;
  listPools(ctx): Promise<PoolState[]>;
  quote(pool, assetIn, amountIn): SwapResult;   // pure, no I/O
}
```

`PoolState` is a discriminated union on `model`: `orderbook` (bids and asks), `constant-product`, `stable` (with `amp` and USD `rates`) and `weighted` (with `weights`). Map the venue's native data into one of these and the router, depth metrics and detectors work unchanged. If the venue needs a model that is not here (for example concentrated liquidity), add a variant to `PoolState`, its math in `pricing/`, and tests.

Working examples: `FixtureVenueAdapter` serves the six fixture venues in `@tidemind/fixtures`.

To add a venue:

1. Add its metadata to `packages/fixtures/src/venues.ts` (or a live config) with a docs URL you have read.
2. Implement the adapter in `apps/web/server/data/adapters/`. Live adapters must pass an `AbortSignal` to every fetch and throw `ApiFailure("UPSTREAM_UNAVAILABLE", ...)` on failure.
3. Register it in `server/data/registry.ts`.
4. Add tests: pool normalization from a recorded response, and a quote against known reserves.
5. Never hardcode contract addresses you have not confirmed in the venue's own docs. Put them in config and cite the source in `docs/research.md`.

## Price sources

Interface: `PriceSource` in the same file, `getUsdPrices(assetIds, ctx)`. Used for USD normalization and analytics only, never for execution. `FixturePriceSource` is the working example. Candidates: a Horizon trade-aggregation source, or an oracle reader over RPC.

## Quoting strategies

Strategies are listed in `QUOTING_STRATEGIES` (`server/data/services/quoting.ts`) and validated by `QuotingStrategyIdSchema`. A strategy changes how quotes are placed (spread, skew, levels). It never relaxes risk limits; the simulator enforces limits before producing any quote. To add one, extend the schema enum, add its branch in `simulateQuoting`, and add a test that it respects every limit.

## LLM providers

Interface: `LlmProvider` in `packages/ai/src/types.ts`. Implement `complete()`:

- Combine the caller's `signal` with a timeout using `timedSignal` from `providers/shared.ts`.
- Request structured output if the provider supports it (`toStrictJsonSchema(request.schema)`), then always validate with `parseStructuredOutput`.
- Map HTTP failures with `errorKindFromStatus`, and pass `retry-after` through `parseRetryAfterMs`.
- Read model IDs from config, not code. Add the env vars to `AiConfigSchema`, `buildProviders` and `.env.example`.
- Test with a mocked `fetch`: success, 429, timeout, invalid JSON and schema failure. See `packages/ai/test/providers.test.ts`.

## Charts and components

UI primitives are in `apps/web/components/ui`, charts in `components/charts` (line, depth, stacked bar, meter, sparkline; hand-written SVG with keyboard readouts). Missing today: candlesticks, heatmaps, table filters beyond the pools table, CSV export. Each is a drafted issue in `docs/issues`.

## Locales

See [i18n.md](i18n.md).
