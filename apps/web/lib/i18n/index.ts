import en from "@/locales/en.json";

export type Messages = typeof en;

type Join<K extends string, P extends string> = `${K}.${P}`;

/** Every dot path in the message tree that ends at a string. */
export type MessageKey<T = Messages> = {
  [K in keyof T & string]: T[K] extends string ? K : T[K] extends object ? Join<K, MessageKey<T[K]>> : never;
}[keyof T & string];

export type Vars = Record<string, string | number>;

export const locales = {
  en: { label: "English", messages: en },
} as const;

export type Locale = keyof typeof locales;
export const defaultLocale: Locale = "en";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && value in locales;
}

function lookup(messages: unknown, key: string): string | null {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return null;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : null;
}

export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export type Translator = (key: MessageKey, vars?: Vars) => string;

/**
 * Looks up a key in the active locale and falls back to English, so a
 * partially translated locale never shows a raw key.
 */
export function createTranslator(locale: Locale = defaultLocale): Translator {
  const messages = locales[locale].messages;
  return (key, vars) => interpolate(lookup(messages, key) ?? lookup(en, key) ?? key, vars);
}

export const t = createTranslator(defaultLocale);
