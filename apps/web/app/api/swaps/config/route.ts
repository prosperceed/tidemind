import { defineHandler } from "@/server/http/handler";
import { swapConfig } from "@/server/swaps/service";

export const GET = defineHandler("swapConfig", async ({ network }) => ({ source: "live", data: swapConfig(network) }));
