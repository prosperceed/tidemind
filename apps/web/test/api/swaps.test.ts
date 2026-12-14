import { Keypair, Networks, TransactionBuilder, type Operation, type Transaction } from "@stellar/stellar-base";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as quote } from "@/app/api/routes/quote/route";
import { GET as config } from "@/app/api/swaps/config/route";
import { POST as prepare } from "@/app/api/swaps/prepare/route";
import { POST as submit } from "@/app/api/swaps/submit/route";
import { invalidateRuntimeCaches } from "@/server/admin/runtime";
import { setAdminStoreForTests } from "@/server/admin/registry";
import { resetMarketContextsForTests } from "@/server/data/registry";
import { resetServerEnvForTests } from "@/server/env";
import { resetSwapRateLimitForTests } from "@/server/swaps/limits";
import { TEST_WALLET_ADDRESS, anonymousRequest, expectOk, getRequest, postRequest, readEnvelope, signInTestWallet } from "../helpers";
import { horizonFetch } from "../live-helpers";
import { testWallet } from "../wallet-helpers";

/** Secret of TEST_WALLET_ADDRESS, from the SEP-53 test vectors. Test-only; holds nothing. */
const TEST_WALLET_SECRET = "SAKICEVQLYWGSOJS4WW7HZJWAHZVEEBS527LHK5V4MLJALYKICQCJXMW";
const USDC_ISSUER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
const TREASURY = testWallet().address;
const SAME_ORIGIN = { origin: "http://localhost:3000", host: "localhost:3000" };

type AccountOptions = { xlm?: string; usdc?: string | null; subentries?: number };

function account(id: string, options: AccountOptions = {}) {
  const balances: Record<string, string>[] = [
    { asset_type: "native", balance: options.xlm ?? "1000.0000000", selling_liabilities: "0.0000000", buying_liabilities: "0.0000000" },
  ];
  if (options.usdc !== null) {
    balances.push({
      asset_type: "credit_alphanum4",
      asset_code: "USDC",
      asset_issuer: USDC_ISSUER,
      balance: options.usdc ?? "50.0000000",
      limit: "922337203685.4775807",
      selling_liabilities: "0.0000000",
      buying_liabilities: "0.0000000",
    });
  }
  return { id, sequence: "4000000000", subentry_count: options.subentries ?? 1, num_sponsoring: 0, num_sponsored: 0, balances };
}

let accounts: Record<string, ReturnType<typeof account> | null>;
let submitted: string[];
let submitResponse: () => Response;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

beforeEach(async () => {
  vi.stubEnv("TIDEMIND_DATA_SOURCE", "live");
  vi.stubEnv("STELLAR_MAINNET_HORIZON_URL", "https://horizon.example");
  vi.stubEnv("SWAPS_ENABLED", "true");
  vi.stubEnv("SWAP_FEE_BPS", "30");
  vi.stubEnv("SWAP_FEE_TREASURY", TREASURY);
  accounts = { [TEST_WALLET_ADDRESS]: account(TEST_WALLET_ADDRESS), [TREASURY]: account(TREASURY, { usdc: null }) };
  submitted = [];
  submitResponse = () => json({ hash: "a".repeat(64), ledger: 65_800_000, successful: true });
  vi.stubGlobal(
    "fetch",
    horizonFetch({
      extra: (url, init) => {
        if (url.pathname.startsWith("/accounts/")) {
          const found = accounts[url.pathname.split("/")[2] ?? ""];
          return found ? json(found) : json({ status: 404 }, 404);
        }
        if (url.pathname === "/fee_stats") return json({ last_ledger_base_fee: "100", fee_charged: { p70: "200" } });
        if (url.pathname === "/transactions" && init?.method === "POST") {
          submitted.push(String(init.body));
          return submitResponse();
        }
        return undefined;
      },
    }),
  );
  resetServerEnvForTests();
  resetMarketContextsForTests();
  setAdminStoreForTests(null);
  invalidateRuntimeCaches();
  resetSwapRateLimitForTests();
  // A fresh wallet store per test also clears swap preparations.
  await signInTestWallet();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetServerEnvForTests();
  resetMarketContextsForTests();
});

const QUOTE = { from: "xlm", to: "usdc", amount: "100", slippageBps: 50 };

async function bestRoute(request = QUOTE) {
  const data = await expectOk("routeQuote", await quote(postRequest("/api/routes/quote?network=mainnet", request)));
  if (!data.bestRouteId) throw new Error("no route");
  return data.bestRouteId;
}

async function prepared(request = QUOTE) {
  const routeId = await bestRoute(request);
  return prepare(postRequest("/api/swaps/prepare?network=mainnet", { quote: request, routeId }, SAME_ORIGIN));
}

function sign(xdr: string, secret = TEST_WALLET_SECRET): string {
  const transaction = TransactionBuilder.fromXDR(xdr, Networks.PUBLIC) as Transaction;
  transaction.sign(Keypair.fromSecret(secret));
  return transaction.toXDR();
}

describe("swap config", () => {
  it("is off unless the server enables it", async () => {
    vi.stubEnv("SWAPS_ENABLED", "");
    resetServerEnvForTests();
    const data = await expectOk("swapConfig", await config(getRequest("/api/swaps/config?network=mainnet")));
    expect(data).toMatchObject({ enabled: false, reason: "disabled", feeBps: 30, maxFeeBps: 50 });
    expect((await prepared()).status).toBe(503);
  });

  it("turns off, without failing other routes, when its settings do not fit", async () => {
    vi.stubEnv("SWAP_FEE_TREASURY", "");
    resetServerEnvForTests();
    const data = await expectOk("swapConfig", await config(getRequest("/api/swaps/config?network=mainnet")));
    expect(data).toMatchObject({ enabled: false, reason: "misconfigured" });
    const response = await prepare(postRequest("/api/swaps/prepare?network=mainnet", { quote: QUOTE, routeId: "route-x" }, SAME_ORIGIN));
    expect(response.status).toBe(503);
    const body = await readEnvelope("swapPrepare", response);
    expect(body.ok ? null : body.error.message).toContain("SWAP_FEE_TREASURY");
  });

  it("runs on mainnet only", async () => {
    expect((await expectOk("swapConfig", await config(getRequest("/api/swaps/config?network=mainnet")))).enabled).toBe(true);
    const testnet = await expectOk("swapConfig", await config(getRequest("/api/swaps/config?network=testnet")));
    expect(testnet).toMatchObject({ enabled: false, reason: "network" });
  });

  it("needs a signed-in wallet", async () => {
    expect((await config(anonymousRequest("/api/swaps/config"))).status).toBe(401);
  });
});

describe("prepare a swap", () => {
  it("builds an unsigned path payment with a minimum received, a deadline and the fee", async () => {
    const data = await expectOk("swapPrepare", await prepared());
    expect(data.canSubmit).toBe(true);
    expect(data.source).toBe(TEST_WALLET_ADDRESS);
    expect(data.fee).toMatchObject({ bps: 30, amount: "0.3000000", asset: "xlm", treasury: TREASURY, waived: null });
    expect(Number(data.minOut)).toBeLessThan(Number(data.expectedOut));
    expect(Number(data.minOut)).toBeGreaterThan(0);

    const transaction = TransactionBuilder.fromXDR(data.xdr ?? "", Networks.PUBLIC) as Transaction;
    expect(transaction.source).toBe(TEST_WALLET_ADDRESS);
    expect(transaction.signatures).toHaveLength(0);
    expect(transaction.hash().toString("hex")).toBe(data.preparationId);
    expect(Number(transaction.timeBounds?.maxTime)).toBe(Math.floor(Date.parse(data.expiresAt) / 1000));

    const swaps = transaction.operations.filter((op): op is Operation.PathPaymentStrictSend => op.type === "pathPaymentStrictSend");
    expect(swaps.length).toBe(data.legs.length);
    for (const [index, op] of swaps.entries()) {
      expect(op.destination).toBe(TEST_WALLET_ADDRESS);
      expect(op.sendAsset.isNative()).toBe(true);
      expect(op.destAsset.getCode()).toBe("USDC");
      expect(op.destMin).toBe(data.legs[index]?.minOut);
    }
    const sent = swaps.reduce((sum, op) => sum + Number(op.sendAmount), 0);
    expect(sent).toBeCloseTo(99.7, 7);

    const fee = transaction.operations.find((op): op is Operation.Payment => op.type === "payment");
    expect(fee).toMatchObject({ destination: TREASURY, amount: "0.3000000" });
  });

  it("waives the fee when the treasury cannot hold the input asset", async () => {
    const data = await expectOk("swapPrepare", await prepared({ from: "usdc", to: "xlm", amount: "10", slippageBps: 50 }));
    expect(data.fee).toMatchObject({ amount: "0.0000000", waived: "treasury-cannot-hold" });
    const transaction = TransactionBuilder.fromXDR(data.xdr ?? "", Networks.PUBLIC) as Transaction;
    expect(transaction.operations.some((op) => op.type === "payment")).toBe(false);
  });

  it("charges no fee when none is configured", async () => {
    vi.stubEnv("SWAP_FEE_BPS", "0");
    resetServerEnvForTests();
    const data = await expectOk("swapPrepare", await prepared());
    expect(data.fee).toMatchObject({ bps: 0, amount: "0.0000000", waived: "no-fee" });
  });

  it("refuses to build when the wallet cannot receive the output", async () => {
    accounts[TEST_WALLET_ADDRESS] = account(TEST_WALLET_ADDRESS, { usdc: null });
    const data = await expectOk("swapPrepare", await prepared());
    expect(data.canSubmit).toBe(false);
    expect(data.xdr).toBeNull();
    expect(data.checks.find((check) => check.id === "trustline")).toMatchObject({ status: "fail" });
  });

  it("refuses to build when the balance is short, counting the XLM reserve", async () => {
    accounts[TEST_WALLET_ADDRESS] = account(TEST_WALLET_ADDRESS, { xlm: "101.0000000", subentries: 3 });
    const data = await expectOk("swapPrepare", await prepared());
    expect(data.canSubmit).toBe(false);
    expect(data.checks.find((check) => check.id === "balance")).toMatchObject({ status: "fail" });
  });

  it("refuses to build for an account that does not exist", async () => {
    accounts[TEST_WALLET_ADDRESS] = null;
    const data = await expectOk("swapPrepare", await prepared());
    expect(data.checks.find((check) => check.id === "account")).toMatchObject({ status: "fail" });
    expect(data.xdr).toBeNull();
  });

  it("asks for a new quote when the route is gone", async () => {
    const response = await prepare(postRequest("/api/swaps/prepare?network=mainnet", { quote: QUOTE, routeId: "route-gone" }, SAME_ORIGIN));
    expect(response.status).toBe(409);
  });

  it("refuses cross-site requests", async () => {
    const routeId = await bestRoute();
    const response = await prepare(postRequest("/api/swaps/prepare?network=mainnet", { quote: QUOTE, routeId }, { origin: "https://evil.example", host: "localhost:3000" }));
    expect(response.status).toBe(403);
  });
});

describe("submit a swap", () => {
  it("relays the transaction the wallet signed, once", async () => {
    const data = await expectOk("swapPrepare", await prepared());
    const signedXdr = sign(data.xdr ?? "");
    const result = await expectOk("swapSubmit", await submit(postRequest("/api/swaps/submit?network=mainnet", { preparationId: data.preparationId, signedXdr }, SAME_ORIGIN)));
    expect(result).toEqual({ hash: "a".repeat(64), ledger: 65_800_000, transactionUrl: `https://horizon.example/transactions/${"a".repeat(64)}` });
    expect(submitted).toHaveLength(1);
    expect(new URLSearchParams(submitted[0]).get("tx")).toBe(signedXdr);

    const again = await submit(postRequest("/api/swaps/submit?network=mainnet", { preparationId: data.preparationId, signedXdr }, SAME_ORIGIN));
    expect(again.status).toBe(409);
    expect(submitted).toHaveLength(1);
  });

  it("submits through a fresh server instance, because preparations live in the wallet store", async () => {
    const data = await expectOk("swapPrepare", await prepared());
    // A serverless deploy may run submit on another instance: drop this one's in-process state.
    resetServerEnvForTests();
    resetMarketContextsForTests();
    const result = await submit(postRequest("/api/swaps/submit?network=mainnet", { preparationId: data.preparationId, signedXdr: sign(data.xdr ?? "") }, SAME_ORIGIN));
    expect(result.status).toBe(200);
    expect(submitted).toHaveLength(1);
  });

  it("refuses an unsigned or wrongly signed transaction", async () => {
    const data = await expectOk("swapPrepare", await prepared());
    const unsigned = await submit(postRequest("/api/swaps/submit?network=mainnet", { preparationId: data.preparationId, signedXdr: data.xdr }, SAME_ORIGIN));
    expect(unsigned.status).toBe(422);
    const other = await submit(
      postRequest("/api/swaps/submit?network=mainnet", { preparationId: data.preparationId, signedXdr: sign(data.xdr ?? "", Keypair.random().secret()) }, SAME_ORIGIN),
    );
    expect(other.status).toBe(422);
    expect(submitted).toHaveLength(0);
  });

  it("refuses a transaction it did not prepare", async () => {
    const data = await expectOk("swapPrepare", await prepared());
    const transaction = TransactionBuilder.fromXDR(data.xdr ?? "", Networks.PUBLIC) as Transaction;
    const changed = TransactionBuilder.cloneFrom(transaction, { fee: "1000" }).build();
    changed.sign(Keypair.fromSecret(TEST_WALLET_SECRET));
    const response = await submit(postRequest("/api/swaps/submit?network=mainnet", { preparationId: data.preparationId, signedXdr: changed.toXDR() }, SAME_ORIGIN));
    expect(response.status).toBe(403);
    expect(submitted).toHaveLength(0);
  });

  it("explains a network rejection in plain words", async () => {
    submitResponse = () => json({ title: "Transaction Failed", extras: { result_codes: { transaction: "tx_failed", operations: ["op_under_dest_min"] } } }, 400);
    const data = await expectOk("swapPrepare", await prepared());
    const response = await submit(postRequest("/api/swaps/submit?network=mainnet", { preparationId: data.preparationId, signedXdr: sign(data.xdr ?? "") }, SAME_ORIGIN));
    const body = await readEnvelope("swapSubmit", response);
    expect(response.status).toBe(422);
    expect(body.ok ? null : body.error).toMatchObject({ code: "TRANSACTION_FAILED", message: expect.stringContaining("slippage") });
  });
});
