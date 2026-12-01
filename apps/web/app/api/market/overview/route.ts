import { defineHandler } from "@/server/http/handler";
import { currentSnapshot } from "@/server/market";
import { getOverview } from "@/server/data/services/market";

export const GET = defineHandler("marketOverview", async ({ signal }) => {
  const snapshot = await currentSnapshot(signal);
  return { source: snapshot.context.source, data: getOverview(snapshot) };
});
