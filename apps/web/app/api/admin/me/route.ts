import { defineHandler } from "@/server/http/handler";
import { requireAdmin, toMe } from "@/server/admin/session";

export const GET = defineHandler("adminMe", async ({ request }) => {
  const context = await requireAdmin(request, "viewer", { allowPendingPasswordChange: true });
  return { source: "live", data: toMe(context) };
});
