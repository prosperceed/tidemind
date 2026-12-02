import { createHash } from "node:crypto";
import { prompts } from "@tidemind/ai";
import { defineHandler } from "@/server/http/handler";
import { ApiFailure } from "@/server/http/errors";
import { aiRateLimit, getAiRuntime } from "@/server/ai";
import { getAdminStore } from "@/server/admin/registry";
import { getAiSettings } from "@/server/admin/runtime";
import { getMarketContext } from "@/server/data/registry";

export const POST = defineHandler("explainRoute", async ({ request, body, network, signal }) => {
  const settings = await getAiSettings();
  const decision = aiRateLimit(request, settings.rateLimitPerMinute);
  if (!decision.allowed) {
    throw new ApiFailure("RATE_LIMITED", "Too many requests. Try again shortly.", { retryAfterSeconds: decision.retryAfterSeconds });
  }

  const started = performance.now();
  const result = await getAiRuntime().routeExplainer.explain(body, signal, { modelCallsEnabled: settings.modelCallsEnabled });

  void getAdminStore()
    .then((store) =>
      store?.recordAiRequest({
        agent: "route-explainer",
        promptVersion: prompts.routeExplainer.version,
        inputHash: createHash("sha256").update(JSON.stringify(body.quote.request) + body.selectedRouteId).digest("hex"),
        origin: result.provenance.origin,
        provider: result.provenance.provider,
        model: result.provenance.model,
        fallbackReason: result.provenance.fallbackReason,
        latencyMs: Math.round(performance.now() - started),
      }),
    )
    .catch((error: unknown) => console.error("[ai] could not record request", error instanceof Error ? error.message : ""));

  return { source: getMarketContext(network).source, data: result };
});
