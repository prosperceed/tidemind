import { defineHandler } from "@/server/http/handler";
import { getAdminOverview } from "@/server/admin/operations-service";
import { requireAdmin } from "@/server/admin/session";

export const GET = defineHandler("adminOverview", async ({ request, signal }) => {
  const context = await requireAdmin(request, "viewer");
  return { source: "live", data: await getAdminOverview(context, signal) };
});
