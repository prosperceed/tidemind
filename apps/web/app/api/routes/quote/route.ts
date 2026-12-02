import { defineHandler } from "@/server/http/handler";
import { ApiFailure } from "@/server/http/errors";
import { currentSnapshot } from "@/server/market";
import { quoteRoutes } from "@/server/data/router/fixture-router";

export const POST = defineHandler("routeQuote", async ({ body, network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  for (const asset of [body.from, body.to]) {
    if (!snapshot.context.assets.some((candidate) => candidate.id === asset)) {
      throw new ApiFailure("NOT_FOUND", `Unknown asset: ${asset}`);
    }
  }
  return { source: snapshot.context.source, data: quoteRoutes(snapshot, body) };
});
