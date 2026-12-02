import "server-only";
import { createHash } from "node:crypto";
import type { Insight, InsightList, Severity } from "@tidemind/schemas";
import { splitPairId } from "@tidemind/schemas";
import { prompts } from "@tidemind/ai";
import { getAiRuntime } from "./ai";
import { getAdminStore } from "./admin/registry";
import { getAiSettings } from "./admin/runtime";
import type { MarketSnapshot } from "./data/snapshot";
import { assetCode } from "./data/snapshot";

/** How many insights per request get model-written text. The rest keep the template. */
const MAX_MODEL_INSIGHTS = 6;
const RANK: Record<Severity, number> = { high: 3, medium: 2, low: 1 };

function venueName(snapshot: MarketSnapshot, id: string): string {
  return snapshot.adapters.get(id)?.venue.name ?? id;
}

/**
 * Rewrites the most severe insights with the insight-writer agent. Inputs are
 * the public facts already on the card (pair, kind, venues, signals); text that
 * the model cannot produce falls back to the template already there.
 */
export async function writeInsightText(list: InsightList, snapshot: MarketSnapshot, signal?: AbortSignal): Promise<InsightList> {
  const settings = await getAiSettings();
  const writer = getAiRuntime().insightWriter;
  const chosen = new Set(
    [...list.items]
      .sort((a, b) => RANK[b.severity] - RANK[a.severity])
      .slice(0, MAX_MODEL_INSIGHTS)
      .map((item) => item.id),
  );

  const items = await Promise.all(
    list.items.map(async (item): Promise<Insight> => {
      if (!chosen.has(item.id)) return item;
      const { base, quote } = splitPairId(item.pairId);
      const started = performance.now();
      const input = {
        kind: item.kind,
        severity: item.severity,
        pair: `${assetCode(snapshot, base)}/${assetCode(snapshot, quote)}`,
        venues: item.venueIds.map((id) => venueName(snapshot, id)),
        signals: item.signals,
      };
      const result = await writer.write(input, { title: item.title, body: item.body }, { modelCallsEnabled: settings.modelCallsEnabled, signal });

      if (result.origin !== "cache") {
        void getAdminStore()
          .then((store) =>
            store?.recordAiRequest({
              agent: "insight-writer",
              promptVersion: prompts.insightWriter.version,
              inputHash: createHash("sha256").update(JSON.stringify(input)).digest("hex"),
              origin: result.origin,
              provider: result.provider,
              model: result.model,
              fallbackReason: result.fallbackReason,
              latencyMs: Math.round(performance.now() - started),
            }),
          )
          .catch(() => undefined);
      }

      if (result.origin === "fallback") return item;
      return {
        ...item,
        title: result.title,
        body: result.body,
        text: { origin: "model", provider: result.provider, promptVersion: result.promptVersion },
      };
    }),
  );
  return { ...list, items };
}
