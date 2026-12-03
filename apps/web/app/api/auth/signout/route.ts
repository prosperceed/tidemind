import { defineHandler } from "@/server/http/handler";
import { assertSameOrigin } from "@/server/http/origin";
import { signOut } from "@/server/wallet/service";

export const POST = defineHandler("walletSignOut", async ({ request }) => {
  assertSameOrigin(request);
  return { source: "live", data: { ok: true }, headers: { "set-cookie": await signOut(request) } };
});
