import { defineHandler } from "@/server/http/handler";
import { assertSameOrigin } from "@/server/http/origin";
import { walletSignInRateLimit } from "@/server/wallet/limits";
import { createChallenge } from "@/server/wallet/service";

export const POST = defineHandler(
  "walletChallenge",
  async ({ request, body }) => {
    assertSameOrigin(request);
    return { source: "live", data: await createChallenge(request, body) };
  },
  { rateLimit: walletSignInRateLimit },
);
