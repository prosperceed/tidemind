import { StellarAccountIdSchema } from "@tidemind/schemas";

export type WalletSession = {
  connectorId: string;
  address: string;
  /** Network name the wallet reports, for example "TESTNET". Null if it did not say. */
  walletNetwork: string | null;
};

export type WalletErrorCode = "not-installed" | "rejected" | "invalid-address" | "unknown";

export class WalletError extends Error {
  readonly code: WalletErrorCode;
  constructor(code: WalletErrorCode, message: string) {
    super(message);
    this.name = "WalletError";
    this.code = code;
  }
}

/**
 * Read-only wallet connection. Phase 1 connectors only read the public key and
 * network; there is deliberately no sign method on this interface.
 */
export interface WalletConnector {
  readonly id: string;
  readonly name: string;
  connect(): Promise<WalletSession>;
  disconnect(): Promise<void>;
}

export function assertAccountId(value: unknown): string {
  const parsed = StellarAccountIdSchema.safeParse(value);
  if (!parsed.success) throw new WalletError("invalid-address", "Wallet returned an invalid public key");
  return parsed.data;
}
