import { StellarAccountIdSchema } from "@tidemind/schemas";

export type WalletConnection = {
  connectorId: string;
  address: string;
  /** Network name the wallet reports, for example "TESTNET". Null if it did not say. */
  walletNetwork: string | null;
};

export type WalletErrorCode =
  | "not-installed"
  | "rejected"
  | "invalid-address"
  | "wrong-account"
  | "verify-failed"
  | "not-configured"
  | "unknown";

export class WalletError extends Error {
  readonly code: WalletErrorCode;
  constructor(code: WalletErrorCode, message: string) {
    super(message);
    this.name = "WalletError";
    this.code = code;
  }
}

/**
 * A wallet Tidemind can sign in with. It reads the public key and signs one
 * plain-text sign-in message (SEP-53). There is deliberately no method that
 * signs a transaction or an auth entry.
 */
export interface WalletConnector {
  readonly id: string;
  readonly name: string;
  connect(): Promise<WalletConnection>;
  /** Returns the base64 SEP-53 signature of `message` by `address`. */
  signMessage(message: string, address: string): Promise<string>;
  disconnect(): Promise<void>;
}

export function assertAccountId(value: unknown): string {
  const parsed = StellarAccountIdSchema.safeParse(value);
  if (!parsed.success) throw new WalletError("invalid-address", "Wallet returned an invalid public key");
  return parsed.data;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
