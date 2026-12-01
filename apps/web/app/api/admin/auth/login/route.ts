import { defineHandler } from "@/server/http/handler";
import { login } from "@/server/admin/auth-service";
import { assertSameOrigin } from "@/server/admin/session";

export const POST = defineHandler("adminLogin", async ({ request, body }) => {
  assertSameOrigin(request);
  const { me, cookie } = await login(request, body);
  return { source: "live", data: me, headers: { "set-cookie": cookie } };
});
