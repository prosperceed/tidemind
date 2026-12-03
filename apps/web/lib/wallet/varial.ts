import { WalletError, assertAccountId, bytesToBase64, type WalletConnection, type WalletConnector } from "./connector";

type ApiErrorShape = { message?: string } | undefined;

function failed(error: ApiErrorShape): boolean {
  return Boolean(error);
}

/**
 * Freighter, now renamed Varial, through @stellar/varial-sdk. The SDK is
 * loaded only when the user clicks sign in, so it never weighs on page load.
 */
export class VarialConnector implements WalletConnector {
  readonly id = "varial";
  readonly name = "Freighter (Varial)";

  async connect(): Promise<WalletConnection> {
    const sdk = await import("@stellar/varial-sdk");

    const connection = await sdk.isConnected();
    if (failed(connection.error) || !connection.isConnected) {
      throw new WalletError("not-installed", "Freighter (Varial) extension was not detected");
    }

    const access = await sdk.requestAccess();
    if (failed(access.error) || !access.address) {
      throw new WalletError("rejected", "The wallet declined the connection request");
    }

    const network = await sdk.getNetwork();
    return {
      connectorId: this.id,
      address: assertAccountId(access.address),
      walletNetwork: failed(network.error) ? null : network.network || null,
    };
  }

  async signMessage(message: string, address: string): Promise<string> {
    const sdk = await import("@stellar/varial-sdk");
    const result = await sdk.signMessage(message, { address });
    if (failed(result.error) || !result.signedMessage) {
      throw new WalletError("rejected", "The wallet declined to sign the sign-in message");
    }
    if (result.signerAddress && result.signerAddress !== address) {
      throw new WalletError("wrong-account", "The wallet signed with a different account");
    }
    // Current extensions return base64; older ones returned raw bytes.
    return typeof result.signedMessage === "string" ? result.signedMessage : bytesToBase64(new Uint8Array(result.signedMessage));
  }

  async signTransaction(xdr: string, networkPassphrase: string, address: string): Promise<string> {
    const sdk = await import("@stellar/varial-sdk");
    const result = await sdk.signTransaction(xdr, { networkPassphrase, address });
    if (failed(result.error) || !result.signedTxXdr) {
      throw new WalletError("rejected", "The wallet declined to sign the transaction");
    }
    if (result.signerAddress && result.signerAddress !== address) {
      throw new WalletError("wrong-account", "The wallet signed with a different account");
    }
    return result.signedTxXdr;
  }

  async disconnect(): Promise<void> {
    const sdk = await import("@stellar/varial-sdk");
    await sdk.disconnect();
  }
}
