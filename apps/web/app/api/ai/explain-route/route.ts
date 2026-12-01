import { defineHandler } from "@/server/http/handler";
import { aiRateLimit, getAiRuntime } from "@/server/ai";
import { getMarketContext } from "@/server/data/registry";

export const POST = defineHandler(
  "explainRoute",
  async ({ body, signal }) => {
    const result = await getAiRuntime().routeExplainer.explain(body, signal);
    return { source: getMarketContext().source, data: result };
  },
  { rateLimit: aiRateLimit },
);
