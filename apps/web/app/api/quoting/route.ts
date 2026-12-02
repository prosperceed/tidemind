import { defineHandler } from "@/server/http/handler";
import { currentSnapshot } from "@/server/market";
import { getQuotingState } from "@/server/data/services/quoting";

export const GET = defineHandler("quotingState", async ({ network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  return { source: snapshot.context.source, data: getQuotingState(snapshot) };
});
