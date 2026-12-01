/** 32-bit FNV-1a hash, used to seed deterministic fixture generators. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Mulberry32 PRNG. Same seed, same sequence, on every machine. */
export function seededRandom(seed: number | string): () => number {
  let state = typeof seed === "string" ? hashString(seed) : seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Formats an asset amount as a decimal string with Stellar's 7-digit precision. */
export function toDecimalString(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return value.toFixed(7).replace(/\.?0+$/, "");
}
