import { defineHandler } from "@/server/http/handler";
import { currentSession } from "@/server/wallet/service";

export const GET = defineHandler("walletSession", async ({ request }) => ({
  source: "live",
  data: { session: await currentSession(request) },
}));
