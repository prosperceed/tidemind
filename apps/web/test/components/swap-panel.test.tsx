// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RouteCandidate, SwapPreparation } from "@tidemind/schemas";
import { WalletError } from "@/lib/wallet/connector";
import type * as WalletStore from "@/lib/wallet/store";

const signTransactionWithWallet = vi.fn(async (xdr: string, passphrase: string) => `signed:${xdr}:${passphrase.length}`);
vi.mock("@/lib/wallet/store", async (importOriginal) => ({
  ...(await importOriginal<typeof WalletStore>()),
  signTransactionWithWallet: (xdr: string, passphrase: string) => signTransactionWithWallet(xdr, passphrase),
}));

const { SwapPanel } = await import("@/features/routes/swap-panel");

// jsdom has no <dialog> methods.
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute("open");
};

const ADDRESS = "GBXFXNDLV4LSWA4VB7YIL5GBD7BVNR22SGBTDKMO2SBZZHDXSKZYCP7L";

const ROUTE: RouteCandidate = {
  id: "route-abc",
  rank: 1,
  legs: [{ share: 1, amountIn: "100", amountOut: "11.5", hops: [{ venueId: "sdex", poolId: "sdex-xlm-usdc", assetIn: "xlm", assetOut: "usdc", amountIn: "100", amountOut: "11.5", feeBps: 0, priceImpactBps: 2 }] }],
  amountIn: "100",
  amountOut: "11.5",
  minAmountOut: "11.44",
  effectivePrice: 0.115,
  priceImpactBps: 2,
  feeBps: 0,
  fees: [],
  venues: ["sdex"],
  hopCount: 1,
  isSplit: false,
  shortfallBps: 0,
  warnings: [],
};

function preparation(overrides: Partial<SwapPreparation> = {}): SwapPreparation {
  return {
    preparationId: "b".repeat(64),
    xdr: "AAAAunsigned",
    networkPassphrase: "Public Global Stellar Network ; September 2015",
    network: "mainnet",
    source: ADDRESS,
    from: "xlm",
    to: "usdc",
    amountIn: "100.0000000",
    fee: { bps: 30, amount: "0.3000000", asset: "xlm", treasury: ADDRESS, waived: null },
    legs: [{ sendAmount: "99.7000000", path: [], venues: ["sdex"], expectedOut: "11.4655000", minOut: "11.4081725" }],
    expectedOut: "11.4655000",
    minOut: "11.4081725",
    slippageBps: 50,
    priceImpactBps: 2,
    networkFeeXlm: "0.0000400",
    expiresAt: new Date(Date.now() + 120_000).toISOString(),
    checks: [
      { id: "venues", status: "pass", message: "Every hop is on the SDEX." },
      { id: "trustline", status: "pass", message: "Your account can receive USDC." },
    ],
    canSubmit: true,
    ...overrides,
  };
}

function ok(data: unknown) {
  return Response.json({ ok: true, data, meta: { requestId: crypto.randomUUID(), generatedAt: new Date().toISOString(), source: "live", network: "mainnet" } });
}

let calls: { path: string; body: unknown }[];
let config: Record<string, unknown>;
let prepared: SwapPreparation;

beforeEach(() => {
  calls = [];
  config = { enabled: true, reason: null, network: "mainnet", feeBps: 30, maxFeeBps: 50, venues: ["sdex", "classic-pools"] };
  prepared = preparation();
  signTransactionWithWallet.mockClear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const path = new URL(input, "http://localhost").pathname;
      calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : null });
      if (path === "/api/swaps/config") return ok(config);
      if (path === "/api/swaps/prepare") return ok(prepared);
      if (path === "/api/swaps/submit") return ok({ hash: "c".repeat(64), ledger: 65_800_001, transactionUrl: `https://horizon.example/transactions/${"c".repeat(64)}` });
      return Response.json({ ok: false, error: { code: "NOT_FOUND", message: "nope", requestId: "x" } }, { status: 404 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPanel(route = ROUTE) {
  return render(<SwapPanel route={route} request={{ from: "xlm", to: "usdc", amount: "100", slippageBps: 50 }} assets={[]} />);
}

describe("SwapPanel", () => {
  it("says why swaps are unavailable instead of showing a button", async () => {
    config = { ...config, enabled: false, reason: "network" };
    renderPanel();
    expect(await screen.findByText(/mainnet only/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Review swap/ })).not.toBeInTheDocument();
  });

  it("does not offer Soroban routes", async () => {
    renderPanel({ ...ROUTE, venues: ["sdex", "aquarius"] });
    expect(await screen.findByText(/Soroban venue/)).toBeInTheDocument();
  });

  it("reviews, signs in the wallet and submits the exact transaction", async () => {
    renderPanel();
    await userEvent.click(await screen.findByRole("button", { name: /Review swap/ }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("11.4082 USDC")).toBeInTheDocument();
    expect(within(dialog).getByText(/0.3 XLM/)).toBeInTheDocument();
    expect(calls.find((call) => call.path === "/api/swaps/prepare")?.body).toMatchObject({ routeId: "route-abc", quote: { from: "xlm", to: "usdc" } });

    await userEvent.click(within(dialog).getByRole("button", { name: /Sign and swap/ }));
    expect(await within(dialog).findByText(/ledger 65800001/)).toBeInTheDocument();
    expect(signTransactionWithWallet).toHaveBeenCalledWith("AAAAunsigned", prepared.networkPassphrase);
    expect(calls.find((call) => call.path === "/api/swaps/submit")?.body).toEqual({
      preparationId: prepared.preparationId,
      signedXdr: `signed:AAAAunsigned:${prepared.networkPassphrase.length}`,
    });
  });

  it("sends nothing when the wallet declines", async () => {
    signTransactionWithWallet.mockRejectedValueOnce(new WalletError("rejected", "declined"));
    renderPanel();
    await userEvent.click(await screen.findByRole("button", { name: /Review swap/ }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(await within(dialog).findByRole("button", { name: /Sign and swap/ }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("declined in the wallet");
    expect(calls.some((call) => call.path === "/api/swaps/submit")).toBe(false);
  });

  it("will not sign when a check fails", async () => {
    prepared = preparation({ canSubmit: false, xdr: null, checks: [{ id: "trustline", status: "fail", message: "Your account has no trustline for USDC." }] });
    renderPanel();
    await userEvent.click(await screen.findByRole("button", { name: /Review swap/ }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(/no trustline for USDC/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /Sign and swap/ })).toBeDisabled();
  });
});
