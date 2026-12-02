import "server-only";
import type { AdminAiState, AdminOverview, AdminVenue, AiRuntimeSettings, VenueOverrideRequest } from "@tidemind/schemas";
import { getAiRuntime } from "../ai";
import { getServerEnv } from "../env";
import { ApiFailure } from "../http/errors";
import { getMarketContext } from "../data/registry";
import { loadSnapshot } from "../data/snapshot";
import { audit, toAuditEntry } from "./audit";
import { getAiSettings, getVenueOverrides, invalidateRuntimeCaches, saveAiSettings, statusOverrides } from "./runtime";
import type { AdminContext } from "./session";

/** Admin views read the primary network: mainnet, which is live when TIDEMIND_DATA_SOURCE=live. */
const ADMIN_NETWORK = "mainnet" as const;

export async function listAdminVenues(signal?: AbortSignal): Promise<AdminVenue[]> {
  const context = getMarketContext(ADMIN_NETWORK);
  const now = new Date();
  const overrides = await getVenueOverrides();
  const [adapterView, effectiveView] = await Promise.all([
    loadSnapshot(context, now, signal),
    loadSnapshot(context, now, signal, statusOverrides(overrides)),
  ]);

  return context.adapters.map((adapter) => {
    const override = overrides.get(adapter.venue.id) ?? null;
    return {
      id: adapter.venue.id,
      name: adapter.venue.name,
      kind: adapter.venue.kind,
      adapterId: adapter.id,
      adapterStatus: adapterView.statuses.get(adapter.venue.id) ?? "offline",
      effectiveStatus: effectiveView.statuses.get(adapter.venue.id) ?? "offline",
      poolCount: adapterView.pools.filter((pool) => pool.venueId === adapter.venue.id).length,
      override: override
        ? { status: override.status, reason: override.reason, updatedBy: override.updatedBy, updatedAt: override.updatedAt.toISOString() }
        : null,
    };
  });
}

export async function setVenueOverride(context: AdminContext, input: VenueOverrideRequest, signal?: AbortSignal): Promise<AdminVenue[]> {
  if (!getMarketContext(ADMIN_NETWORK).adapters.some((adapter) => adapter.venue.id === input.venueId)) {
    throw new ApiFailure("NOT_FOUND", `Unknown venue: ${input.venueId}`);
  }
  if (input.status === null) {
    const cleared = await context.store.clearVenueOverride(input.venueId);
    if (cleared) await audit(context, "venue.override_cleared", { type: "venue", id: input.venueId });
  } else {
    await context.store.setVenueOverride({ venueId: input.venueId, status: input.status, reason: input.reason, updatedBy: context.user.email });
    await audit(context, "venue.override_set", { type: "venue", id: input.venueId }, { status: input.status, reason: input.reason });
  }
  invalidateRuntimeCaches();
  return listAdminVenues(signal);
}

export async function getAdminAiState(context: Pick<AdminContext, "store">): Promise<AdminAiState> {
  const env = getServerEnv();
  const runtime = getAiRuntime();
  const [settings, stats, requests] = await Promise.all([getAiSettings(), runtime.cache.stats(), context.store.listAiRequests(25)]);
  return {
    settings,
    providers: [
      {
        id: "groq",
        configured: Boolean(env.GROQ_API_KEY),
        models: { fast: env.GROQ_MODEL_FAST ?? null, reasoning: env.GROQ_MODEL_REASONING ?? null },
      },
      {
        id: "ollama",
        configured: Boolean(env.OLLAMA_BASE_URL),
        models: { fast: env.OLLAMA_MODEL_FAST ?? null, reasoning: env.OLLAMA_MODEL_REASONING ?? null },
      },
    ],
    activeChain: runtime.providerIds,
    cache: { kind: runtime.cache.kind, ...stats },
    recentRequests: requests.map((request) => ({
      id: String(request.id),
      agent: request.agent,
      origin: request.origin,
      provider: request.provider,
      model: request.model,
      fallbackReason: request.fallbackReason,
      latencyMs: request.latencyMs,
      createdAt: request.createdAt.toISOString(),
    })),
  };
}

export async function updateAiSettings(context: AdminContext, settings: AiRuntimeSettings): Promise<AdminAiState> {
  const before = await getAiSettings();
  await saveAiSettings(settings, context.user.id);
  await audit(context, "ai.settings_updated", { type: "setting", id: "ai" }, {
    modelCallsEnabled: settings.modelCallsEnabled,
    rateLimitPerMinute: settings.rateLimitPerMinute,
    previousModelCallsEnabled: before.modelCallsEnabled,
    previousRateLimitPerMinute: before.rateLimitPerMinute,
  });
  return getAdminAiState(context);
}

export async function clearAiCache(context: AdminContext): Promise<number> {
  const cleared = await getAiRuntime().cache.clear();
  await audit(context, "ai.cache_cleared", { type: "cache", id: "ai" }, { entries: cleared });
  return cleared;
}

export async function getAdminOverview(context: AdminContext, signal?: AbortSignal): Promise<AdminOverview> {
  const env = getServerEnv();
  const runtime = getAiRuntime();
  let database: AdminOverview["database"] = { reachable: false, latencyMs: null };
  try {
    database = { reachable: true, latencyMs: await context.store.ping() };
  } catch {
    database = { reachable: false, latencyMs: null };
  }

  const [venues, settings, cache, requests, users, activity] = await Promise.all([
    listAdminVenues(signal),
    getAiSettings(),
    runtime.cache.stats(),
    context.store.countAiRequestsSince(new Date(Date.now() - 24 * 60 * 60 * 1000)),
    context.store.listUsers(),
    context.store.listAudit({ limit: 8 }),
  ]);

  return {
    version: process.env.npm_package_version ?? "0.1.0",
    dataSource: env.TIDEMIND_DATA_SOURCE,
    storage: context.store.kind,
    database,
    venues: {
      active: venues.filter((venue) => venue.effectiveStatus === "active").length,
      degraded: venues.filter((venue) => venue.effectiveStatus === "degraded").length,
      offline: venues.filter((venue) => venue.effectiveStatus === "offline").length,
      overridden: venues.filter((venue) => venue.override).length,
    },
    ai: { modelCallsEnabled: settings.modelCallsEnabled, chain: runtime.providerIds, cacheEntries: cache.entries, requests24h: requests },
    admins: {
      active: users.filter((user) => user.status === "active").length,
      disabled: users.filter((user) => user.status === "disabled").length,
    },
    recentActivity: activity.map(toAuditEntry),
  };
}
