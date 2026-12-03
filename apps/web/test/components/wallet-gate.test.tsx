// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const ADDRESS = "GBXFXNDLV4LSWA4VB7YIL5GBD7BVNR22SGBTDKMO2SBZZHDXSKZYCP7L";
const SESSION = {
  address: ADDRESS,
  network: "mainnet",
  signedInAt: "2026-12-03T00:00:00.000Z",
  expiresAt: "2026-12-10T00:00:00.000Z",
  storage: "memory",
};

const sdk = {
  isConnected: vi.fn(async () => ({ isConnected: true })),
  requestAccess: vi.fn(async () => ({ address: ADDRESS })),
  getNetwork: vi.fn(async () => ({ network: "PUBLIC" })),
  signMessage: vi.fn(async (): Promise<{ signedMessage: string | null; signerAddress: string; error?: { message: string } }> => ({
    signedMessage: "c2lnbmF0dXJl",
    signerAddress: ADDRESS,
  })),
  disconnect: vi.fn(async () => undefined),
};
vi.mock("@stellar/varial-sdk", () => sdk);

function ok(data: unknown) {
  return Response.json({ ok: true, data, meta: { requestId: crypto.randomUUID(), generatedAt: new Date().toISOString(), source: "live", network: "mainnet" } });
}

function fail(status: number, code: string) {
  return Response.json({ ok: false, error: { code, message: code, requestId: crypto.randomUUID() } }, { status });
}

let calls: { path: string; body: unknown }[] = [];
let signedIn = false;
let verifyStatus = 200;

// Compile the gate's module graph once, so the first test does not pay for it inside its timeout.
beforeAll(async () => {
  await import("@/components/wallet/wallet-gate");
}, 30_000);

beforeEach(() => {
  vi.resetModules();
  calls = [];
  signedIn = false;
  verifyStatus = 200;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const path = new URL(input, "http://localhost").pathname;
      calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : null });
      if (path === "/api/auth/session") return ok({ session: signedIn ? SESSION : null });
      if (path === "/api/auth/wallet/challenge") {
        return ok({ challengeId: crypto.randomUUID(), message: "localhost wants you to sign in", expiresAt: "2026-12-03T00:05:00.000Z" });
      }
      if (path === "/api/auth/wallet/verify") return verifyStatus === 200 ? ok(SESSION) : fail(verifyStatus, "UNAUTHORIZED");
      return fail(404, "NOT_FOUND");
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function renderGate() {
  const { WalletGate } = await import("@/components/wallet/wallet-gate");
  return render(
    <WalletGate>
      <p>dashboard content</p>
    </WalletGate>,
  );
}

describe("WalletGate", () => {
  it("shows the sign-in screen instead of the app when no wallet is signed in", async () => {
    await renderGate();
    expect(await screen.findByRole("heading", { name: "Sign in to Tidemind" })).toBeInTheDocument();
    expect(screen.queryByText("dashboard content")).not.toBeInTheDocument();
    expect(screen.getByText("No transaction, no funds moved")).toBeInTheDocument();
  });

  it("shows the app straight away for an existing session", async () => {
    signedIn = true;
    await renderGate();
    expect(await screen.findByText("dashboard content")).toBeInTheDocument();
  });

  it("signs in: challenge, wallet signature, verify, then the app", async () => {
    await renderGate();
    await userEvent.click(await screen.findByRole("button", { name: /Sign in with wallet/ }));
    expect(await screen.findByText("dashboard content")).toBeInTheDocument();
    expect(sdk.signMessage).toHaveBeenCalledWith("localhost wants you to sign in", { address: ADDRESS });
    expect(calls.map((call) => call.path)).toEqual(["/api/auth/session", "/api/auth/wallet/challenge", "/api/auth/wallet/verify"]);
    expect(calls[2]?.body).toMatchObject({ address: ADDRESS, signature: "c2lnbmF0dXJl" });
  });

  it("stays on sign-in and explains when the wallet declines", async () => {
    sdk.signMessage.mockResolvedValueOnce({ signedMessage: null, signerAddress: "", error: { message: "The user rejected this request." } });
    await renderGate();
    await userEvent.click(await screen.findByRole("button", { name: /Sign in with wallet/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("declined");
    expect(screen.queryByText("dashboard content")).not.toBeInTheDocument();
    expect(calls.some((call) => call.path === "/api/auth/wallet/verify")).toBe(false);
  });

  it("stays on sign-in when the server rejects the signature", async () => {
    verifyStatus = 401;
    await renderGate();
    await userEvent.click(await screen.findByRole("button", { name: /Sign in with wallet/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be verified");
  });
});
