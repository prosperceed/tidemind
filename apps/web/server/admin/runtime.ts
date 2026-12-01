import "server-only";
import { AiRuntimeSettingsSchema, type AiRuntimeSettings, type VenueStatus } from "@tidemind/schemas";
import { getServerEnv } from "../env";
import { getAdminStore } from "./registry";
import type { VenueOverrideRecord } from "./store";

const CACHE_MS = 10_000;
const AI_SETTINGS_KEY = "ai";

type Cached<T> = { value: T; at: number };
let aiSettings: Cached<AiRuntimeSettings> | null = null;
let overrides: Cached<Map<string, VenueOverrideRecord>> | null = null;

function defaults(): AiRuntimeSettings {
  return { modelCallsEnabled: true, rateLimitPerMinute: getServerEnv().AI_RATE_LIMIT_PER_MINUTE };
}

/**
 * AI settings admins can change at runtime. Cached for 10 seconds per server
 * instance, so changes apply everywhere within that window. Falls back to env
 * defaults when there is no store or the store is unreachable.
 */
export async function getAiSettings(now = Date.now()): Promise<AiRuntimeSettings> {
  if (aiSettings && now - aiSettings.at < CACHE_MS) return aiSettings.value;
  let value = defaults();
  try {
    const store = await getAdminStore();
    const stored = store ? AiRuntimeSettingsSchema.safeParse(await store.getSetting(AI_SETTINGS_KEY)) : null;
    if (stored?.success) value = stored.data;
  } catch (error) {
    console.error("[admin] could not read AI settings, using defaults", error instanceof Error ? error.message : "");
  }
  aiSettings = { value, at: now };
  return value;
}

export async function saveAiSettings(settings: AiRuntimeSettings, updatedBy: string): Promise<void> {
  const store = await getAdminStore();
  if (!store) return;
  await store.setSetting(AI_SETTINGS_KEY, settings, updatedBy);
  aiSettings = { value: settings, at: Date.now() };
}

/** Venue status overrides set by admins, cached like the AI settings. Never throws. */
export async function getVenueOverrides(now = Date.now()): Promise<Map<string, VenueOverrideRecord>> {
  if (overrides && now - overrides.at < CACHE_MS) return overrides.value;
  let value = new Map<string, VenueOverrideRecord>();
  try {
    const store = await getAdminStore();
    if (store) value = new Map((await store.listVenueOverrides()).map((record) => [record.venueId, record]));
  } catch (error) {
    console.error("[admin] could not read venue overrides, ignoring them", error instanceof Error ? error.message : "");
  }
  overrides = { value, at: now };
  return value;
}

export function statusOverrides(records: Map<string, VenueOverrideRecord>): Map<string, VenueStatus> {
  return new Map([...records].map(([venueId, record]) => [venueId, record.status]));
}

export function invalidateRuntimeCaches(): void {
  aiSettings = null;
  overrides = null;
}
