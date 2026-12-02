const compactUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const fullUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const centsUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** USD with a sensible precision. Null means "not tracked" and renders as n/a. */
export function formatUsd(value: number | null, mode: "compact" | "full" | "cents" = "compact"): string {
  if (value === null || !Number.isFinite(value)) return "n/a";
  if (mode === "full") return fullUsd.format(value);
  if (mode === "cents") return centsUsd.format(value);
  return Math.abs(value) < 1_000 ? fullUsd.format(value) : compactUsd.format(value);
}

export function formatSignedUsd(value: number): string {
  const formatted = formatUsd(Math.abs(value), "cents");
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return formatted;
}

export function formatBps(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "n/a";
  return `${value.toFixed(digits)} bps`;
}

export function formatPct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "n/a";
  return `${value.toFixed(digits)}%`;
}

/** Formats an asset amount with sensible precision for its size. */
export function formatAmount(value: number | string): string {
  const number = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(number)) return "n/a";
  const abs = Math.abs(number);
  const digits = abs >= 1_000_000 ? 0 : abs >= 1_000 ? 2 : abs >= 1 ? 4 : 7;
  return number.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return "n/a";
  const abs = Math.abs(value);
  const digits = abs >= 100 ? 2 : abs >= 1 ? 4 : abs >= 0.01 ? 6 : 8;
  return value.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: Math.min(2, digits) });
}

/** "3m", "2h", "4d". Rounded down, never negative. */
export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function minutesSince(iso: string, now: number = Date.now()): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 5)}...${address.slice(-5)}` : address;
}
