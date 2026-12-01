import { z } from "zod";
import { AssetListSchema } from "./assets";
import { VenueListSchema, PoolListSchema, PoolsQuerySchema } from "./venues";
import { DepthQuerySchema, MarketOverviewSchema, PairDepthSchema } from "./market";
import { RouteQuoteRequestSchema, RouteQuoteSchema } from "./routes";
import { ExplainRouteRequestSchema, ExplainRouteResponseSchema } from "./ai";
import { InsightListSchema, InsightsQuerySchema } from "./insights";
import { BacktestConfigSchema, BacktestResultSchema } from "./simulator";
import { QuotingSimulationRequestSchema, QuotingSimulationSchema, QuotingStateSchema } from "./quoting";
import { HealthSchema, NetworkInfoSchema, NetworkQuerySchema } from "./system";

type EndpointDef = {
  method: "GET" | "POST";
  path: `/api/${string}`;
  query?: z.ZodType;
  body?: z.ZodType;
  response: z.ZodType;
};

const EmptyQuerySchema = z.object({});

/**
 * The full Tidemind HTTP contract. Route handlers validate against these
 * schemas and the SDK parses responses with them, so a change here is a
 * change to the public API. Document it in docs/api.md.
 */
export const endpoints = {
  health: { method: "GET", path: "/api/health", query: EmptyQuerySchema, response: HealthSchema },
  network: {
    method: "GET",
    path: "/api/network",
    query: NetworkQuerySchema,
    response: NetworkInfoSchema,
  },
  assets: { method: "GET", path: "/api/assets", query: EmptyQuerySchema, response: AssetListSchema },
  venues: { method: "GET", path: "/api/venues", query: EmptyQuerySchema, response: VenueListSchema },
  pools: { method: "GET", path: "/api/pools", query: PoolsQuerySchema, response: PoolListSchema },
  marketOverview: {
    method: "GET",
    path: "/api/market/overview",
    query: EmptyQuerySchema,
    response: MarketOverviewSchema,
  },
  marketDepth: {
    method: "GET",
    path: "/api/market/depth",
    query: DepthQuerySchema,
    response: PairDepthSchema,
  },
  routeQuote: {
    method: "POST",
    path: "/api/routes/quote",
    body: RouteQuoteRequestSchema,
    response: RouteQuoteSchema,
  },
  explainRoute: {
    method: "POST",
    path: "/api/ai/explain-route",
    body: ExplainRouteRequestSchema,
    response: ExplainRouteResponseSchema,
  },
  insights: {
    method: "GET",
    path: "/api/insights",
    query: InsightsQuerySchema,
    response: InsightListSchema,
  },
  runBacktest: {
    method: "POST",
    path: "/api/simulations",
    body: BacktestConfigSchema,
    response: BacktestResultSchema,
  },
  quotingState: {
    method: "GET",
    path: "/api/quoting",
    query: EmptyQuerySchema,
    response: QuotingStateSchema,
  },
  quotingSimulate: {
    method: "POST",
    path: "/api/quoting/simulate",
    body: QuotingSimulationRequestSchema,
    response: QuotingSimulationSchema,
  },
} as const satisfies Record<string, EndpointDef>;

export type Endpoints = typeof endpoints;
export type EndpointName = keyof Endpoints;
export type EndpointResponse<N extends EndpointName> = z.infer<Endpoints[N]["response"]>;
export type EndpointQuery<N extends EndpointName> = Endpoints[N] extends { query: z.ZodType }
  ? z.input<Endpoints[N]["query"]>
  : never;
export type EndpointBody<N extends EndpointName> = Endpoints[N] extends { body: z.ZodType }
  ? z.input<Endpoints[N]["body"]>
  : never;
