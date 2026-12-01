import { defineHandler } from "@/server/http/handler";
import { getMarketContext } from "@/server/data/registry";

export const GET = defineHandler("assets", async () => {
  const { source, assets } = getMarketContext();
  return { source, data: { items: [...assets] } };
});
