import { InsightTextSchema, type InsightWriterInput } from "@tidemind/schemas";
import type { CheckResult } from "./checks";

const ADVICE = [/\byou should (buy|sell|trade)\b/i, /\b(buy|sell) now\b/i, /\bguarantee/i, /\bwill (rise|fall|go up|go down)\b/i];
const ACCOUNT = /\b[GC][A-Z2-7]{55}\b/;

/** Content checks for one insight. They catch invented facts and forbidden claims, not style. */
export function checkInsightText(output: unknown, input: InsightWriterInput): CheckResult[] {
  const parsed = InsightTextSchema.safeParse(output);
  if (!parsed.success) return [{ name: "schema-valid", passed: false, detail: parsed.error.message }];
  const text = `${parsed.data.title} ${parsed.data.body}`;
  const numbers = input.signals.flatMap((signal) => signal.value.match(/-?[\d,]+(\.\d+)?/g) ?? []).map((value) => value.replace(/,/g, ""));
  const usesASignal = numbers.some((value) => text.replace(/,/g, "").includes(value));

  return [
    { name: "schema-valid", passed: true },
    { name: "names-the-pair", passed: text.includes(input.pair) || text.includes(input.pair.replace("/", " ")) },
    { name: "uses-a-measured-value", passed: usesASignal },
    { name: "no-trading-advice", passed: !ADVICE.some((pattern) => pattern.test(text)) },
    { name: "no-account-ids", passed: !ACCOUNT.test(text) },
    {
      name: "no-manipulation-claim",
      passed: input.kind !== "manipulation-risk" || !/\b(was|is|were|has been) manipulated\b/i.test(text),
    },
  ];
}
