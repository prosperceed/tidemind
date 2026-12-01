import { RouteExplanationSchema, type RouteExplanation, type RouteQuote } from "@tidemind/schemas";

export type CheckResult = { name: string; passed: boolean; detail?: string };

const VENUE_LABELS: Record<string, string[]> = {
  sdex: ["sdex"],
  "classic-pools": ["classic"],
  soroswap: ["soroswap"],
  aquarius: ["aquarius"],
  phoenix: ["phoenix"],
  comet: ["comet"],
};

const ADVICE_PATTERNS = [/\byou should (buy|sell|trade)\b/i, /\bsign (the|this) transaction\b/i, /\bguarantee/i];
const ACCOUNT_PATTERN = /\b[GC][A-Z2-7]{55}\b/;

/**
 * Basic content checks for a route explanation. They do not judge prose
 * quality; they catch the failures that matter: wrong shape, invented or
 * missing facts, leaked identifiers and advice the agent must never give.
 */
export function checkRouteExplanation(output: unknown, quote: RouteQuote, selectedRouteId: string): CheckResult[] {
  const parsed = RouteExplanationSchema.safeParse(output);
  if (!parsed.success) return [{ name: "schema-valid", passed: false, detail: parsed.error.message }];
  const explanation: RouteExplanation = parsed.data;
  const route = quote.routes.find((candidate) => candidate.id === selectedRouteId);
  const raw = [explanation.summary, ...explanation.reasons.flatMap((reason) => [reason.title, reason.detail]), ...explanation.risks].join(" ");
  const text = raw.toLowerCase();

  const venueMentioned = (route?.venues ?? []).some((venue) => (VENUE_LABELS[venue] ?? [venue]).some((label) => text.includes(label)));

  return [
    { name: "schema-valid", passed: true },
    { name: "mentions-destination-asset", passed: text.includes(quote.request.to.toLowerCase()) },
    { name: "mentions-a-chosen-venue", passed: venueMentioned },
    { name: "no-account-ids", passed: !ACCOUNT_PATTERN.test(raw) },
    { name: "no-trading-advice", passed: !ADVICE_PATTERNS.some((pattern) => pattern.test(text)) },
    {
      name: "warnings-become-risks",
      passed: (route?.warnings.length ?? 0) === 0 || explanation.risks.length > 0,
    },
    {
      name: "low-confidence-with-warnings",
      passed: (route?.warnings.length ?? 0) === 0 || explanation.confidence !== "high",
    },
  ];
}
