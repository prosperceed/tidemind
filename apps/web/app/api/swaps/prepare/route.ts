import { defineHandler } from "@/server/http/handler";
import { ApiFailure } from "@/server/http/errors";
import { assertSameOrigin } from "@/server/http/origin";
import { swapRateLimit } from "@/server/swaps/limits";
import { prepareSwap } from "@/server/swaps/service";

export const POST = defineHandler(
  "swapPrepare",
  async ({ request, body, network, signal, wallet }) => {
    assertSameOrigin(request);
    if (!wallet) throw new ApiFailure("UNAUTHORIZED", "Sign in with your Stellar wallet to continue");
    return { source: "live", data: await prepareSwap({ address: wallet.session.publicKey, network, body, signal }) };
  },
  { rateLimit: swapRateLimit },
);
