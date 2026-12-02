import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { InsightTextSchema, InsightWriterInputSchema, type InsightText, type InsightWriterInput } from "@tidemind/schemas";
import { z } from "zod";

export type InsightEvalCase = { name: string; input: InsightWriterInput; template: InsightText };

const DIR = fileURLToPath(new URL("./insight-fixtures/", import.meta.url));
const CaseSchema = z.object({ input: InsightWriterInputSchema, template: InsightTextSchema });

/** Findings taken from live mainnet detector output on 2026-12-02, with their template text. */
export function loadInsightCases(): InsightEvalCase[] {
  return readdirSync(DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => ({ name: file.replace(/\.json$/, ""), ...CaseSchema.parse(JSON.parse(readFileSync(`${DIR}${file}`, "utf8"))) }));
}
