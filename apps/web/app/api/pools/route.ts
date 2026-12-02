import { defineHandler } from "@/server/http/handler";
import { currentSnapshot } from "@/server/market";
import { listPools } from "@/server/data/services/market";

export const GET = defineHandler("pools", async ({ query, network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  return { source: snapshot.context.source, data: listPools(snapshot, query) };
});
