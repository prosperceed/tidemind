import { defineHandler } from "@/server/http/handler";
import { getServerEnv } from "@/server/env";
import { getMarketContext } from "@/server/data/registry";

const PASSPHRASES = {
  testnet: "Test SDF Network ; September 2015",
  mainnet: "Public Global Stellar Network ; September 2015",
} as const;

export const GET = defineHandler("network", async ({ query }) => {
  const env = getServerEnv();
  const { source } = getMarketContext(query.network);
  const testnet = query.network === "testnet";
  return {
    source,
    data: {
      network: query.network,
      passphrase: PASSPHRASES[query.network],
      horizonUrl: (testnet ? env.STELLAR_TESTNET_HORIZON_URL : env.STELLAR_MAINNET_HORIZON_URL) ?? null,
      rpcUrl: (testnet ? env.STELLAR_TESTNET_RPC_URL : env.STELLAR_MAINNET_RPC_URL) ?? null,
      dataSource: source,
      checkedAt: new Date().toISOString(),
    },
  };
});
