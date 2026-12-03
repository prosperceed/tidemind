import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { sep53Hash, verifySignedMessage } from "@/server/wallet/sep53";
import { decodeAccountId } from "@/server/wallet/strkey";
import { testWallet } from "../wallet-helpers";

/** Test vectors from SEP-53 1.0.0 (stellar-protocol/ecosystem/sep-0053.md). */
const ADDRESS = "GBXFXNDLV4LSWA4VB7YIL5GBD7BVNR22SGBTDKMO2SBZZHDXSKZYCP7L";
const HELLO_SIGNATURE = "fO5dbYhXUhBMhe6kId/cuVq/AfEnHRHEvsP8vXh03M1uLpi5e46yO2Q8rEBzu3feXQewcQE5GArp88u6ePK6BA==";
const JAPANESE_SIGNATURE = "CDU265Xs8y3OWbB/56H9jPgUss5G9A0qFuTqH2zs2YDgTm+++dIfmAEceFqB7bhfN3am59lCtDXrCtwH2k1GBA==";

describe("account id decoding", () => {
  it("decodes a valid G address to 32 bytes", () => {
    expect(decodeAccountId(ADDRESS)).toHaveLength(32);
  });

  it("rejects a bad checksum, a wrong version byte and the wrong length", () => {
    expect(decodeAccountId(`${ADDRESS.slice(0, 55)}M`)).toBeNull();
    expect(decodeAccountId(`C${ADDRESS.slice(1)}`)).toBeNull();
    expect(decodeAccountId(ADDRESS.slice(0, 55))).toBeNull();
  });
});

describe("SEP-53 signature verification", () => {
  it("accepts the published test vectors", () => {
    expect(verifySignedMessage(ADDRESS, "Hello, World!", HELLO_SIGNATURE)).toBe(true);
    expect(verifySignedMessage(ADDRESS, "こんにちは、世界！", JAPANESE_SIGNATURE)).toBe(true);
  });

  it("rejects a changed message, a signature for another message and garbage", () => {
    expect(verifySignedMessage(ADDRESS, "Hello, World", HELLO_SIGNATURE)).toBe(false);
    expect(verifySignedMessage(ADDRESS, "Hello, World!", JAPANESE_SIGNATURE)).toBe(false);
    expect(verifySignedMessage(ADDRESS, "Hello, World!", "AAAA")).toBe(false);
  });

  it("rejects a valid signature from a different key", () => {
    const { privateKey } = generateKeyPairSync("ed25519");
    const signature = sign(null, sep53Hash("Hello, World!"), privateKey).toString("base64");
    expect(verifySignedMessage(ADDRESS, "Hello, World!", signature)).toBe(false);
  });

  it("rejects a signature over the raw message without the SEP-53 prefix", () => {
    const wallet = testWallet();
    expect(decodeAccountId(wallet.address)).not.toBeNull();
    expect(verifySignedMessage(wallet.address, "Hello, World!", wallet.signRaw("Hello, World!"))).toBe(false);
    expect(verifySignedMessage(wallet.address, "Hello, World!", wallet.signMessage("Hello, World!"))).toBe(true);
  });
});
