import { defineHandler } from "@/server/http/handler";
import { requireAdmin } from "@/server/admin/session";
import { resetPassword } from "@/server/admin/user-service";

export const POST = defineHandler("adminResetPassword", async ({ request, body }) => {
  const context = await requireAdmin(request, "owner");
  return { source: "live", data: await resetPassword(context, body.id) };
});
