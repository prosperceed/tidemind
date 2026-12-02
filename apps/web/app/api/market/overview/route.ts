import { defineHandler } from "@/server/http/handler";
import { currentSnapshot } from "@/server/market";
import { getOverview } from "@/server/data/services/market";

export const GET = defineHandler("marketOverview", async ({ network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  return { source: snapshot.context.source, data: getOverview(snapshot) };
});
