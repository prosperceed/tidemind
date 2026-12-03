import { createHash, createPublicKey, verify } from "node:crypto";
import { decodeAccountId } from "./strkey";

/** SEP-53 prefix. It keeps a message signature from ever being valid as a transaction signature. */
export const SEP53_PREFIX = "Stellar Signed Message:\n";

/** SHA-256 of the prefix followed by the UTF-8 message: the value the wallet signs. */
export function sep53Hash(message: string): Buffer {
  return createHash("sha256").update(Buffer.from(SEP53_PREFIX, "utf8")).update(Buffer.from(message, "utf8")).digest();
}

/**
 * Verifies a SEP-53 signature (base64 Ed25519 over sep53Hash(message)) for a
 * Stellar account id. Returns false for any malformed input instead of throwing.
 */
export function verifySignedMessage(address: string, message: string, signatureBase64: string): boolean {
  const publicKey = decodeAccountId(address);
  if (!publicKey) return false;
  const signature = Buffer.from(signatureBase64, "base64");
  if (signature.length !== 64) return false;
  try {
    const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(publicKey).toString("base64url") }, format: "jwk" });
    return verify(null, sep53Hash(message), key, signature);
  } catch {
    return false;
  }
}
