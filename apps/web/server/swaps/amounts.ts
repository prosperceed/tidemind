/** Stellar amounts as integer stroops (1 unit = 10^7 stroops), so swap math never rounds through floats. */
export const STROOPS_PER_UNIT = 10_000_000n;

/** Parses a decimal string with up to 7 fractional digits. */
export function toStroops(value: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,7}))?$/.exec(value);
  if (!match) throw new Error(`Not a Stellar amount: ${value}`);
  const [, whole = "0", fraction = ""] = match;
  return BigInt(whole) * STROOPS_PER_UNIT + BigInt(fraction.padEnd(7, "0"));
}

/** Formats stroops as a 7-decimal string, the form Stellar operations take. */
export function fromStroops(value: bigint): string {
  if (value < 0n) throw new Error("Negative amount");
  const whole = value / STROOPS_PER_UNIT;
  const fraction = (value % STROOPS_PER_UNIT).toString().padStart(7, "0");
  return `${whole}.${fraction}`;
}

/** `value * numerator / denominator`, rounded down. */
export function mulDivDown(value: bigint, numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error("Bad denominator");
  return (value * numerator) / denominator;
}

/** Amount left after giving up `bps`, rounded down. */
export function lessBps(value: bigint, bps: number): bigint {
  return mulDivDown(value, BigInt(10_000 - bps), 10_000n);
}
