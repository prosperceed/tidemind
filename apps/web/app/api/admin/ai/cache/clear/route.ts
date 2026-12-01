import { defineHandler } from "@/server/http/handler";
import { clearAiCache } from "@/server/admin/operations-service";
import { requireAdmin } from "@/server/admin/session";

export const POST = defineHandler("adminAiCacheClear", async ({ request }) => {
  const context = await requireAdmin(request, "operator");
  return { source: "live", data: { cleared: await clearAiCache(context) } };
});
