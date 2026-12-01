import { WalletError, assertAccountId, type WalletConnector, type WalletSession } from "./connector";

type ApiErrorShape = { message?: string } | undefined;

function failed(error: ApiErrorShape): boolean {
  return Boolean(error);
}

/**
 * Freighter, now renamed Varial, through @stellar/varial-sdk. The SDK is
 * loaded only when the user clicks connect, so it never weighs on page load.
 */
export class VarialConnector implements WalletConnector {
  readonly id = "varial";
  readonly name = "Freighter (Varial)";

  async connect(): Promise<WalletSession> {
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

  async disconnect(): Promise<void> {
    const sdk = await import("@stellar/varial-sdk");
    await sdk.disconnect();
  }
}
