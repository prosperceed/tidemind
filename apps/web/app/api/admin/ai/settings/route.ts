import { defineHandler } from "@/server/http/handler";
import { updateAiSettings } from "@/server/admin/operations-service";
import { requireAdmin } from "@/server/admin/session";

export const POST = defineHandler("adminAiSettings", async ({ request, body }) => {
  const context = await requireAdmin(request, "operator");
  return { source: "live", data: await updateAiSettings(context, body) };
});
