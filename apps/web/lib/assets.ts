import type { Asset, PairId } from "@tidemind/schemas";

/** Display code for an asset id, using the loaded asset list when available. */
export function assetCode(id: string, assets?: readonly Asset[]): string {
  return assets?.find((asset) => asset.id === id)?.code ?? id.toUpperCase();
}

export function pairLabel(pairId: PairId, assets?: readonly Asset[]): string {
  const [base = "", quote = ""] = pairId.split("~");
  return `${assetCode(base, assets)}/${assetCode(quote, assets)}`;
}

const VENUE_NAMES: Record<string, string> = {
  sdex: "SDEX",
  "classic-pools": "Classic pools",
  soroswap: "Soroswap",
  aquarius: "Aquarius",
  phoenix: "Phoenix",
  comet: "Comet",
};

export function venueName(id: string): string {
  return VENUE_NAMES[id] ?? id;
}

const VENUE_ORDER = ["sdex", "classic-pools", "soroswap", "aquarius", "phoenix", "comet"];

/** Stable series color per venue, from the single-accent ramp in globals.css. */
export function venueColor(id: string): string {
  const index = VENUE_ORDER.indexOf(id);
  const slot = index === -1 ? 6 : index + 1;
  return `var(--color-series-${Math.min(slot, 6)})`;
}
