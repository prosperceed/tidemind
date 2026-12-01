import { defineHandler } from "@/server/http/handler";
import { getAdminAiState } from "@/server/admin/operations-service";
import { requireAdmin } from "@/server/admin/session";

export const GET = defineHandler("adminAi", async ({ request }) => {
  const context = await requireAdmin(request, "viewer");
  return { source: "live", data: await getAdminAiState(context) };
});
