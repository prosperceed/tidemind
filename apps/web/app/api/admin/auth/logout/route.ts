import { defineHandler } from "@/server/http/handler";
import { logout } from "@/server/admin/auth-service";
import { assertSameOrigin, authenticate } from "@/server/admin/session";

export const POST = defineHandler("adminLogout", async ({ request }) => {
  assertSameOrigin(request);
  const context = await authenticate(request).catch(() => null);
  const cookie = await logout(request, context);
  return { source: "live", data: { ok: true }, headers: { "set-cookie": cookie } };
});
