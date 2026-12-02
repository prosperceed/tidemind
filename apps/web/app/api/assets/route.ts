import { defineHandler } from "@/server/http/handler";
import { currentSnapshot } from "@/server/market";

export const GET = defineHandler("assets", async ({ network, signal }) => {
  const snapshot = await currentSnapshot(network, signal);
  const items = snapshot.context.assets.map((asset) => ({ ...asset, referencePriceUsd: snapshot.usd.get(asset.id) ?? asset.referencePriceUsd }));
  return { source: snapshot.context.source, data: { items } };
});
