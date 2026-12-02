import { defineHandler } from "@/server/http/handler";
import { ApiFailure } from "@/server/http/errors";
import { currentSnapshot } from "@/server/market";
import { getPairDepth } from "@/server/data/services/market";

export const GET = defineHandler("marketDepth", async ({ query, network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  const depth = getPairDepth(snapshot, query.pair);
  if (!depth) throw new ApiFailure("NOT_FOUND", `No pools found for pair ${query.pair}`);
  return { source: snapshot.context.source, data: depth };
});
