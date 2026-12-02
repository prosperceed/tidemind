"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";
import { NetworkSchema } from "@tidemind/schemas";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n";

const STORAGE_KEY = "tidemind.preferences.v2";

const PreferencesSchema = z.object({
  network: NetworkSchema.catch("mainnet"),
  locale: z.string().refine(isLocale).catch(defaultLocale),
  defaultSlippageBps: z.number().int().min(1).max(500).catch(50),
});

export type Preferences = { network: z.infer<typeof NetworkSchema>; locale: Locale; defaultSlippageBps: number };

/** Mainnet by default: it is where real markets are, and Tidemind only reads public data. */
const DEFAULTS: Preferences = { network: "mainnet", locale: defaultLocale, defaultSlippageBps: 50 };

let current: Preferences = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function load(): Preferences {
  if (loaded || typeof window === "undefined") return current;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = PreferencesSchema.safeParse(JSON.parse(raw));
      if (parsed.success) current = parsed.data as Preferences;
    }
  } catch {
    current = DEFAULTS;
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    loaded = false;
    load();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setPreferences(patch: Partial<Preferences>): void {
  current = { ...load(), ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage can be unavailable in private modes; preferences then last for the session only.
  }
  for (const listener of listeners) listener();
}

/** Preferences live in this browser only. They are never sent to the server except the network name. */
export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, load, () => DEFAULTS);
}
