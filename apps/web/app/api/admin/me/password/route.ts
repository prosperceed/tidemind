import { defineHandler } from "@/server/http/handler";
import { changePassword } from "@/server/admin/auth-service";
import { requireAdmin } from "@/server/admin/session";

export const POST = defineHandler("adminChangePassword", async ({ request, body }) => {
  const context = await requireAdmin(request, "viewer", { allowPendingPasswordChange: true });
  await changePassword(context, body);
  return { source: "live", data: { ok: true } };
});
