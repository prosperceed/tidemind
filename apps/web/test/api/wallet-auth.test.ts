import { beforeEach, describe, expect, it } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { GET as overview } from "@/app/api/market/overview/route";
import { GET as network } from "@/app/api/network/route";
import { POST as quote } from "@/app/api/routes/quote/route";
import { GET as session } from "@/app/api/auth/session/route";
import { POST as signout } from "@/app/api/auth/signout/route";
import { POST as challenge } from "@/app/api/auth/wallet/challenge/route";
import { POST as verify } from "@/app/api/auth/wallet/verify/route";
import { endpointAccess, endpoints, type EndpointName } from "@tidemind/schemas";
import { MemoryWalletAuthStore } from "@/server/wallet/memory-store";
import { setWalletAuthStoreForTests } from "@/server/wallet/registry";
import { verifyChallenge, createChallenge } from "@/server/wallet/service";
import { WALLET_SESSION_IDLE_MS, hashWalletToken } from "@/server/wallet/session";
import { anonymousRequest, expectOk, readEnvelope, signInTestWallet } from "../helpers";
import { testWallet } from "../wallet-helpers";

const ORIGIN = "http://localhost:3000";
let store: MemoryWalletAuthStore;
let ip = 0;

function post(path: string, body: unknown, init: { cookie?: string; origin?: string | null } = {}) {
  ip += 1;
  const headers: Record<string, string> = { host: "localhost:3000", "content-type": "application/json", "x-forwarded-for": `10.7.${ip >> 8}.${ip & 255}` };
  if (init.origin !== null) headers.origin = init.origin ?? ORIGIN;
  if (init.cookie) headers.cookie = init.cookie;
  return new Request(`${ORIGIN}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
}

function get(path: string, cookie?: string) {
  return anonymousRequest(path, { headers: cookie ? { cookie } : {} });
}

function cookieFrom(response: Response): string {
  return (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

async function signIn(wallet = testWallet()) {
  const issued = await expectOk("walletChallenge", await challenge(post("/api/auth/wallet/challenge", { address: wallet.address })));
  const response = await verify(
    post("/api/auth/wallet/verify", { challengeId: issued.challengeId, address: wallet.address, signature: wallet.signMessage(issued.message) }),
  );
  return { wallet, issued, response, cookie: cookieFrom(response) };
}

beforeEach(() => {
  store = new MemoryWalletAuthStore();
  setWalletAuthStoreForTests(store);
});

describe("wallet gate", () => {
  it("refuses dashboard data without a wallet session", async () => {
    const response = await overview(get("/api/market/overview"));
    expect(response.status).toBe(401);
    const body = await readEnvelope("marketOverview", response);
    expect(body.ok ? null : body.error.code).toBe("UNAUTHORIZED");
    expect((await quote(post("/api/routes/quote", { from: "xlm", to: "usdc", amount: "100" }))).status).toBe(401);
  });

  it("keeps health and network info public", async () => {
    expect((await health(get("/api/health"))).status).toBe(200);
    expect((await network(get("/api/network?network=testnet"))).status).toBe(200);
  });

  it("gates every endpoint except the listed public and admin ones", () => {
    const access = Object.fromEntries((Object.keys(endpoints) as EndpointName[]).map((name) => [name, endpointAccess(name)]));
    expect(Object.entries(access).filter(([, value]) => value === "public").map(([name]) => name).sort()).toEqual(
      ["health", "network", "walletChallenge", "walletSession", "walletSignOut", "walletVerify"].sort(),
    );
    expect(access.marketOverview).toBe("wallet");
    expect(access.explainRoute).toBe("wallet");
    expect(access.adminMe).toBe("admin");
  });
});

describe("wallet sign-in", () => {
  it("signs in with a SEP-53 signature, stores the wallet and opens the dashboard API", async () => {
    const { wallet, issued, response, cookie } = await signIn();
    expect(issued.message).toContain(wallet.address);
    expect(issued.message).toContain("not a transaction");
    expect(response.status).toBe(200);
    const header = response.headers.get("set-cookie") ?? "";
    expect(header).toMatch(/^tm_wallet_session=[\w-]{43};/);
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Strict");

    const signedIn = await expectOk("walletVerify", response);
    expect(signedIn).toMatchObject({ address: wallet.address, network: "mainnet", storage: "memory" });
    expect(await store.countProfiles()).toBe(1);

    const current = await expectOk("walletSession", await session(get("/api/auth/session", cookie)));
    expect(current.session?.address).toBe(wallet.address);
    expect((await overview(get("/api/market/overview", cookie))).status).toBe(200);
  });

  it("stores the session token only as a hash", async () => {
    const { cookie } = await signIn();
    const token = cookie.split("=")[1] ?? "";
    expect(await store.findSession(token)).toBeNull();
    expect(await store.findSession(hashWalletToken(token))).not.toBeNull();
  });

  it("signs out and closes the API again", async () => {
    const { cookie } = await signIn();
    const out = await signout(post("/api/auth/signout", {}, { cookie }));
    expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
    expect((await overview(get("/api/market/overview", cookie))).status).toBe(401);
    expect((await expectOk("walletSession", await session(get("/api/auth/session", cookie)))).session).toBeNull();
  });

  it("reports no session to anonymous visitors", async () => {
    expect((await expectOk("walletSession", await session(get("/api/auth/session")))).session).toBeNull();
  });

  it("rejects a signature from another key", async () => {
    const wallet = testWallet();
    const impostor = testWallet();
    const issued = await expectOk("walletChallenge", await challenge(post("/api/auth/wallet/challenge", { address: wallet.address })));
    const response = await verify(
      post("/api/auth/wallet/verify", { challengeId: issued.challengeId, address: wallet.address, signature: impostor.signMessage(issued.message) }),
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await store.countProfiles()).toBe(0);
  });

  it("rejects a raw signature without the SEP-53 prefix", async () => {
    const wallet = testWallet();
    const issued = await expectOk("walletChallenge", await challenge(post("/api/auth/wallet/challenge", { address: wallet.address })));
    const response = await verify(
      post("/api/auth/wallet/verify", { challengeId: issued.challengeId, address: wallet.address, signature: wallet.signRaw(issued.message) }),
    );
    expect(response.status).toBe(401);
  });

  it("rejects a challenge used for a different address", async () => {
    const wallet = testWallet();
    const other = testWallet();
    const issued = await expectOk("walletChallenge", await challenge(post("/api/auth/wallet/challenge", { address: wallet.address })));
    const response = await verify(
      post("/api/auth/wallet/verify", { challengeId: issued.challengeId, address: other.address, signature: other.signMessage(issued.message) }),
    );
    expect(response.status).toBe(401);
  });

  it("uses each challenge once", async () => {
    const { wallet, issued } = await signIn();
    const replay = await verify(
      post("/api/auth/wallet/verify", { challengeId: issued.challengeId, address: wallet.address, signature: wallet.signMessage(issued.message) }),
    );
    expect(replay.status).toBe(401);
  });

  it("refuses an expired challenge", async () => {
    const wallet = testWallet();
    const issuedAt = new Date("2026-01-01T00:00:00Z");
    const request = post("/api/auth/wallet/challenge", { address: wallet.address });
    const issued = await createChallenge(request, { address: wallet.address, network: "mainnet" }, issuedAt);
    const later = new Date(issuedAt.getTime() + 6 * 60 * 1000);
    await expect(
      verifyChallenge({ challengeId: issued.challengeId, address: wallet.address, signature: wallet.signMessage(issued.message) }, later),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("ends a session after the idle window", async () => {
    const { cookie } = await signIn();
    const record = await store.findSession(hashWalletToken(cookie.split("=")[1] ?? ""));
    if (!record) throw new Error("session missing");
    await store.touchSession(record.id, new Date(Date.now() - WALLET_SESSION_IDLE_MS - 1000));
    expect((await overview(get("/api/market/overview", cookie))).status).toBe(401);
  });

  it("rejects cross-site sign-in requests", async () => {
    const wallet = testWallet();
    expect((await challenge(post("/api/auth/wallet/challenge", { address: wallet.address }, { origin: "https://evil.example" }))).status).toBe(403);
    expect((await challenge(post("/api/auth/wallet/challenge", { address: wallet.address }, { origin: null }))).status).toBe(403);
  });

  it("rejects an address with a bad checksum", async () => {
    const wallet = testWallet();
    const broken = `${wallet.address.slice(0, 55)}${wallet.address.endsWith("A") ? "B" : "A"}`;
    expect((await challenge(post("/api/auth/wallet/challenge", { address: broken }))).status).toBe(422);
  });

  it("answers NOT_CONFIGURED when no store is available", async () => {
    setWalletAuthStoreForTests(null);
    const wallet = testWallet();
    expect((await challenge(post("/api/auth/wallet/challenge", { address: wallet.address }))).status).toBe(503);
    await signInTestWallet();
  });
});
