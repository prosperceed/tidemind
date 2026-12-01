"use client";

import { useSyncExternalStore } from "react";
import { WalletError, type WalletConnector, type WalletErrorCode, type WalletSession } from "./connector";
import { VarialConnector } from "./varial";

export type WalletState =
  | { status: "disconnected"; session: null; error: null }
  | { status: "connecting"; session: null; error: null }
  | { status: "connected"; session: WalletSession; error: null }
  | { status: "error"; session: null; error: WalletErrorCode };

const DISCONNECTED: WalletState = { status: "disconnected", session: null, error: null };

let state: WalletState = DISCONNECTED;
const listeners = new Set<() => void>();
const connector: WalletConnector = new VarialConnector();

function emit(next: WalletState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The public key is held in memory only, for this tab. It is never written to
 * storage, sent to the Tidemind API, or included in any AI prompt.
 */
export async function connectWallet(): Promise<void> {
  emit({ status: "connecting", session: null, error: null });
  try {
    emit({ status: "connected", session: await connector.connect(), error: null });
  } catch (error) {
    emit({ status: "error", session: null, error: error instanceof WalletError ? error.code : "unknown" });
  }
}

export async function disconnectWallet(): Promise<void> {
  try {
    await connector.disconnect();
  } finally {
    emit(DISCONNECTED);
  }
}

export function useWallet(): WalletState {
  return useSyncExternalStore(subscribe, () => state, () => DISCONNECTED);
}

export const walletConnectorName = connector.name;
