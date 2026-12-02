import { defineHandler } from "@/server/http/handler";
import { getAiRuntime } from "@/server/ai";
import { getMarketContext } from "@/server/data/registry";

export const GET = defineHandler("health", async ({ network }) => {
  const ai = getAiRuntime();
  const { source } = getMarketContext(network);
  return {
    source,
    data: {
      status: "ok",
      version: process.env.npm_package_version ?? "0.1.0",
      dataSource: source,
      ai: { providers: ai.providerIds, cache: ai.cache.kind },
    },
  };
});
