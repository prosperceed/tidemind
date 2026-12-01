import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RouteQuoteSchema, type RouteQuote } from "@tidemind/schemas";

export function loadQuote(name: string): RouteQuote {
  const path = fileURLToPath(new URL(`../evals/fixtures/${name}.json`, import.meta.url));
  return RouteQuoteSchema.parse(JSON.parse(readFileSync(path, "utf8")));
}

export const VALID_EXPLANATION = {
  summary: "This route sends the full order through the SDEX and returns the most USDC.",
  reasons: [
    { title: "Best output", detail: "It returns more than every alternative." },
    { title: "Low impact", detail: "Depth on the SDEX absorbs this size easily." },
  ],
  risks: [],
  confidence: "high",
};

export function chatResponse(content: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  return new Response(
    JSON.stringify({
      model: "test-model",
      choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }],
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    }),
    { status: init.status ?? 200, headers: { "content-type": "application/json", ...init.headers } },
  );
}
