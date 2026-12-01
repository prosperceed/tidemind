import { defineHandler } from "@/server/http/handler";
import { requireAdmin } from "@/server/admin/session";
import { updateUser } from "@/server/admin/user-service";

export const POST = defineHandler("adminUpdateUser", async ({ request, body }) => {
  const context = await requireAdmin(request, "owner");
  return { source: "live", data: await updateUser(context, body) };
});
