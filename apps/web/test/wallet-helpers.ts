import { generateKeyPairSync, sign } from "node:crypto";
import { sep53Hash } from "../server/wallet/sep53";

/** Encodes a raw ed25519 public key (base64url) as a Stellar G address. */
export function addressFor(publicKeyBase64Url: string): string {
  const key = Buffer.from(publicKeyBase64Url, "base64url");
  const payload = Buffer.concat([Buffer.from([6 << 3]), key]);
  let crc = 0;
  for (const byte of payload) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  const bytes = Buffer.concat([payload, Buffer.from([crc & 0xff, crc >> 8])]);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out;
}

/** A throwaway ed25519 keypair that signs like a SEP-53 wallet. */
export function testWallet() {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const jwk = publicKey.export({ format: "jwk" });
  if (!jwk.x) throw new Error("ed25519 key without x");
  return {
    address: addressFor(jwk.x),
    signMessage: (message: string) => sign(null, sep53Hash(message), privateKey).toString("base64"),
    signRaw: (message: string) => sign(null, Buffer.from(message, "utf8"), privateKey).toString("base64"),
  };
}
