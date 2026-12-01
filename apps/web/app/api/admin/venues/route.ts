import { defineHandler } from "@/server/http/handler";
import { listAdminVenues } from "@/server/admin/operations-service";
import { requireAdmin } from "@/server/admin/session";

export const GET = defineHandler("adminVenues", async ({ request, signal }) => {
  await requireAdmin(request, "viewer");
  return { source: "live", data: { items: await listAdminVenues(signal) } };
});
