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
import {
  AdminAiStateSchema,
  AdminCacheClearedSchema,
  AdminChangePasswordRequestSchema,
  AdminCreateUserRequestSchema,
  AdminLoginRequestSchema,
  AdminMeSchema,
  AdminOkSchema,
  AdminOverviewSchema,
  AdminTemporaryPasswordSchema,
  AdminUpdateUserRequestSchema,
  AdminUserIdRequestSchema,
  AdminUserListSchema,
  AdminUserSchema,
  AdminVenueListSchema,
  AiRuntimeSettingsSchema,
  AuditPageSchema,
  AuditQuerySchema,
  VenueOverrideRequestSchema,
} from "./admin";
import { SwapConfigSchema, SwapPreparationSchema, SwapPrepareRequestSchema, SwapResultSchema, SwapSubmitRequestSchema } from "./swaps";
import {
  WalletChallengeRequestSchema,
  WalletChallengeSchema,
  WalletSessionSchema,
  WalletSessionStateSchema,
  WalletSignOutSchema,
  WalletVerifyRequestSchema,
} from "./wallet-auth";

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

  swapConfig: { method: "GET", path: "/api/swaps/config", query: EmptyQuerySchema, response: SwapConfigSchema },
  swapPrepare: { method: "POST", path: "/api/swaps/prepare", body: SwapPrepareRequestSchema, response: SwapPreparationSchema },
  swapSubmit: { method: "POST", path: "/api/swaps/submit", body: SwapSubmitRequestSchema, response: SwapResultSchema },
  walletChallenge: {
    method: "POST",
    path: "/api/auth/wallet/challenge",
    body: WalletChallengeRequestSchema,
    response: WalletChallengeSchema,
  },
  walletVerify: {
    method: "POST",
    path: "/api/auth/wallet/verify",
    body: WalletVerifyRequestSchema,
    response: WalletSessionSchema,
  },
  walletSession: { method: "GET", path: "/api/auth/session", query: EmptyQuerySchema, response: WalletSessionStateSchema },
  walletSignOut: { method: "POST", path: "/api/auth/signout", body: EmptyQuerySchema, response: WalletSignOutSchema },
  adminLogin: { method: "POST", path: "/api/admin/auth/login", body: AdminLoginRequestSchema, response: AdminMeSchema },
  adminLogout: { method: "POST", path: "/api/admin/auth/logout", body: EmptyQuerySchema, response: AdminOkSchema },
  adminMe: { method: "GET", path: "/api/admin/me", query: EmptyQuerySchema, response: AdminMeSchema },
  adminChangePassword: {
    method: "POST",
    path: "/api/admin/me/password",
    body: AdminChangePasswordRequestSchema,
    response: AdminOkSchema,
  },
  adminOverview: { method: "GET", path: "/api/admin/overview", query: EmptyQuerySchema, response: AdminOverviewSchema },
  adminVenues: { method: "GET", path: "/api/admin/venues", query: EmptyQuerySchema, response: AdminVenueListSchema },
  adminVenueOverride: {
    method: "POST",
    path: "/api/admin/venues/override",
    body: VenueOverrideRequestSchema,
    response: AdminVenueListSchema,
  },
  adminAi: { method: "GET", path: "/api/admin/ai", query: EmptyQuerySchema, response: AdminAiStateSchema },
  adminAiSettings: {
    method: "POST",
    path: "/api/admin/ai/settings",
    body: AiRuntimeSettingsSchema,
    response: AdminAiStateSchema,
  },
  adminAiCacheClear: {
    method: "POST",
    path: "/api/admin/ai/cache/clear",
    body: EmptyQuerySchema,
    response: AdminCacheClearedSchema,
  },
  adminUsers: { method: "GET", path: "/api/admin/users", query: EmptyQuerySchema, response: AdminUserListSchema },
  adminCreateUser: {
    method: "POST",
    path: "/api/admin/users",
    body: AdminCreateUserRequestSchema,
    response: AdminTemporaryPasswordSchema,
  },
  adminUpdateUser: {
    method: "POST",
    path: "/api/admin/users/update",
    body: AdminUpdateUserRequestSchema,
    response: AdminUserSchema,
  },
  adminResetPassword: {
    method: "POST",
    path: "/api/admin/users/reset-password",
    body: AdminUserIdRequestSchema,
    response: AdminTemporaryPasswordSchema,
  },
  adminAudit: { method: "GET", path: "/api/admin/audit", query: AuditQuerySchema, response: AuditPageSchema },
} as const satisfies Record<string, EndpointDef>;

export type Endpoints = typeof endpoints;
export type EndpointName = keyof Endpoints;

/**
 * Who may call an endpoint. Health, network info and the wallet sign-in flow
 * are public; admin endpoints check the admin session; everything else needs
 * a signed-in wallet. New endpoints are wallet-only unless listed here.
 */
export type EndpointAccess = "public" | "wallet" | "admin";

const PUBLIC_ENDPOINTS: ReadonlySet<EndpointName> = new Set<EndpointName>([
  "health",
  "network",
  "walletChallenge",
  "walletVerify",
  "walletSession",
  "walletSignOut",
]);

export function endpointAccess(name: EndpointName): EndpointAccess {
  if (name.startsWith("admin")) return "admin";
  return PUBLIC_ENDPOINTS.has(name) ? "public" : "wallet";
}
export type EndpointResponse<N extends EndpointName> = z.infer<Endpoints[N]["response"]>;
export type EndpointQuery<N extends EndpointName> = Endpoints[N] extends { query: z.ZodType }
  ? z.input<Endpoints[N]["query"]>
  : never;
export type EndpointBody<N extends EndpointName> = Endpoints[N] extends { body: z.ZodType }
  ? z.input<Endpoints[N]["body"]>
  : never;
