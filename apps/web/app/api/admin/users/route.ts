import { defineHandler } from "@/server/http/handler";
import { requireAdmin } from "@/server/admin/session";
import { createUser, listUsers } from "@/server/admin/user-service";

export const GET = defineHandler("adminUsers", async ({ request }) => {
  const context = await requireAdmin(request, "owner");
  return { source: "live", data: { items: await listUsers(context) } };
});

export const POST = defineHandler("adminCreateUser", async ({ request, body }) => {
  const context = await requireAdmin(request, "owner");
  return { source: "live", data: await createUser(context, body), headers: { "cache-control": "no-store" } };
});
