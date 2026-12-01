import { defineHandler } from "@/server/http/handler";
import { currentSnapshot } from "@/server/market";
import { listVenues } from "@/server/data/services/market";

export const GET = defineHandler("venues", async ({ signal }) => {
  const snapshot = await currentSnapshot(signal);
  return { source: snapshot.context.source, data: listVenues(snapshot) };
});
