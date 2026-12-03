import { defineHandler } from "@/server/http/handler";
import { assertSameOrigin } from "@/server/http/origin";
import { walletSignInRateLimit } from "@/server/wallet/limits";
import { verifyChallenge } from "@/server/wallet/service";

export const POST = defineHandler(
  "walletVerify",
  async ({ request, body }) => {
    assertSameOrigin(request);
    const { session, cookie } = await verifyChallenge(body);
    return { source: "live", data: session, headers: { "set-cookie": cookie } };
  },
  { rateLimit: walletSignInRateLimit },
);
