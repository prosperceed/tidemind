import { defineHandler } from "@/server/http/handler";
import { setVenueOverride } from "@/server/admin/operations-service";
import { requireAdmin } from "@/server/admin/session";

export const POST = defineHandler("adminVenueOverride", async ({ request, body, signal }) => {
  const context = await requireAdmin(request, "operator");
  return { source: "live", data: { items: await setVenueOverride(context, body, signal) } };
});
