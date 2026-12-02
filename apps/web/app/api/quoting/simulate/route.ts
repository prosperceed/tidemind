import { splitPairId } from "@tidemind/schemas";
import { defineHandler } from "@/server/http/handler";
import { ApiFailure } from "@/server/http/errors";
import { currentSnapshot } from "@/server/market";
import { simulateQuoting } from "@/server/data/services/quoting";

export const POST = defineHandler("quotingSimulate", async ({ body, network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  const { base, quote } = splitPairId(body.strategy.pairId);
  if (!snapshot.usd.has(base) || !snapshot.usd.has(quote)) {
    throw new ApiFailure("NOT_FOUND", `Unknown pair: ${body.strategy.pairId}`);
  }
  return { source: snapshot.context.source, data: simulateQuoting(snapshot, body) };
});
