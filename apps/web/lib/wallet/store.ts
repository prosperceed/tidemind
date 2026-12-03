"use client";

import { useSyncExternalStore } from "react";
import type { Network, WalletSession } from "@tidemind/schemas";
import { createTidemindClient, TidemindApiError } from "@tidemind/sdk";
import { WalletError, type WalletConnector, type WalletErrorCode } from "./connector";
import { VarialConnector } from "./varial";

export type SignInStep = "connect" | "sign" | "verify";

export type WalletState =
  | { status: "checking" }
  | { status: "signed-out"; error: WalletErrorCode | null }
  | { status: "signing-in"; step: SignInStep }
  | { status: "signed-in"; session: WalletSession; walletNetwork: string | null };

const CHECKING: WalletState = { status: "checking" };

let state: WalletState = CHECKING;
let loaded = false;
const listeners = new Set<() => void>();
const connector: WalletConnector = new VarialConnector();
const client = createTidemindClient();

function emit(next: WalletState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function errorCode(error: unknown): WalletErrorCode {
  if (error instanceof WalletError) return error.code;
  if (error instanceof TidemindApiError) {
    if (error.code === "NOT_CONFIGURED") return "not-configured";
    if (error.code === "UNAUTHORIZED") return "verify-failed";
  }
  return "unknown";
}

/** Reads the server session once per page load. Safe to call from every mount. */
export async function loadWalletSession(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const { data } = await client.call("walletSession");
    emit(data.session ? { status: "signed-in", session: data.session, walletNetwork: null } : { status: "signed-out", error: null });
  } catch {
    emit({ status: "signed-out", error: null });
  }
}

/**
 * Wallet sign-in: connect, ask the server for a one-time message, have the
 * wallet sign it (SEP-53, never a transaction), then let the server verify
 * the signature and set an HttpOnly session cookie.
 */
export async function signInWithWallet(network: Network): Promise<void> {
  emit({ status: "signing-in", step: "connect" });
  try {
    const connection = await connector.connect();
    const { data: challenge } = await client.call("walletChallenge", { body: { address: connection.address, network } });
    emit({ status: "signing-in", step: "sign" });
    const signature = await connector.signMessage(challenge.message, connection.address);
    emit({ status: "signing-in", step: "verify" });
    const { data: session } = await client.call("walletVerify", {
      body: { challengeId: challenge.challengeId, address: connection.address, signature },
    });
    emit({ status: "signed-in", session, walletNetwork: connection.walletNetwork });
  } catch (error) {
    emit({ status: "signed-out", error: errorCode(error) });
  }
}

/** Ends the server session, then lets the extension forget this site in the background. */
export async function signOutWallet(): Promise<void> {
  try {
    await client.call("walletSignOut", { body: {} });
  } catch {
    // The cookie is HttpOnly; if the call failed, the next session check shows the truth.
  } finally {
    emit({ status: "signed-out", error: null });
  }
  void connector.disconnect().catch(() => undefined);
}

/** Called when the API says the wallet session ended, so the sign-in screen comes back. */
export function walletSessionEnded(): void {
  if (state.status === "signed-in") emit({ status: "signed-out", error: null });
}

export function useWallet(): WalletState {
  return useSyncExternalStore(subscribe, () => state, () => CHECKING);
}

/**
 * Asks the wallet to sign a swap transaction the user is reviewing. The
 * wallet shows its own summary and the user approves or declines there.
 */
export async function signTransactionWithWallet(xdr: string, networkPassphrase: string): Promise<string> {
  if (state.status !== "signed-in") throw new WalletError("unknown", "Sign in first");
  return connector.signTransaction(xdr, networkPassphrase, state.session.address);
}

export function walletErrorCode(error: unknown): WalletErrorCode {
  return errorCode(error);
}

export const walletConnectorName = connector.name;
