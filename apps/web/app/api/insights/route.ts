import { defineHandler } from "@/server/http/handler";
import { currentSnapshot } from "@/server/market";
import { listInsights } from "@/server/data/services/insights";
import { writeInsightText } from "@/server/insight-text";

export const GET = defineHandler("insights", async ({ query, network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  const insights = await writeInsightText(listInsights(snapshot, query), snapshot, signal);
  return { source: snapshot.context.source, data: insights };
});
