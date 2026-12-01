import { defineHandler } from "@/server/http/handler";
import { currentSnapshot } from "@/server/market";
import { listInsights } from "@/server/data/services/insights";

export const GET = defineHandler("insights", async ({ query, signal }) => {
  const snapshot = await currentSnapshot(signal);
  return { source: snapshot.context.source, data: listInsights(snapshot, query) };
});
