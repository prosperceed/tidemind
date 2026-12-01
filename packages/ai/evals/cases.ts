import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RouteQuoteSchema, type RouteQuote } from "@tidemind/schemas";

export type EvalCase = { name: string; quote: RouteQuote; selectedRouteId: string };

const FIXTURE_DIR = fileURLToPath(new URL("./fixtures/", import.meta.url));

/** Loads every quote fixture and evaluates the explanation of its best route. */
export function loadRouteExplainerCases(): EvalCase[] {
  return readdirSync(FIXTURE_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => {
      const quote = RouteQuoteSchema.parse(JSON.parse(readFileSync(`${FIXTURE_DIR}${file}`, "utf8")));
      if (!quote.bestRouteId) throw new Error(`Fixture ${file} has no best route`);
      return { name: file.replace(/\.json$/, ""), quote, selectedRouteId: quote.bestRouteId };
    });
}
