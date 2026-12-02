import { defineHandler } from "@/server/http/handler";
import { currentSnapshot } from "@/server/market";
import { listVenues } from "@/server/data/services/market";

export const GET = defineHandler("venues", async ({ network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  return { source: snapshot.context.source, data: listVenues(snapshot) };
});
