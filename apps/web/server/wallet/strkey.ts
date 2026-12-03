const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
/** Version byte of an ed25519 public key (G...): 6 << 3. */
const ACCOUNT_ID_VERSION = 6 << 3;

function base32Decode(input: string): Uint8Array | null {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of input) {
    const index = BASE32.indexOf(char);
    if (index < 0) return null;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Uint8Array.from(out);
}

/** CRC16-XModem, the checksum StrKey appends (little-endian). */
function crc16(bytes: Uint8Array): number {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

/**
 * Decodes a Stellar account id (G...) to its 32-byte ed25519 public key, or
 * null when the version byte or checksum is wrong. The regex in the schema
 * only checks the alphabet; this is what proves the key is well formed.
 */
export function decodeAccountId(address: string): Uint8Array | null {
  if (address.length !== 56) return null;
  const raw = base32Decode(address);
  if (!raw || raw.length !== 35 || raw[0] !== ACCOUNT_ID_VERSION) return null;
  const payload = raw.subarray(0, 33);
  const checksum = raw[33]! | (raw[34]! << 8);
  if (crc16(payload) !== checksum) return null;
  return raw.slice(1, 33);
}
