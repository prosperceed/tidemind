import type { RouteExplainerInput, RouteExplanation } from "@tidemind/schemas";

const WARNING_TEXT: Record<string, string> = {
  "high-price-impact": "Price impact is high for this size. A smaller order or a later retry may fill better.",
  "thin-pool": "At least one pool on this route is thin, so the quote can move quickly.",
  "stale-data": "Some venue data is older than usual. The quote may have drifted.",
  "single-venue-concentration": "The whole order depends on one venue, so there is no fallback if it moves.",
};

const VENUE_LABELS: Record<string, string> = {
  sdex: "SDEX",
  "classic-pools": "Classic pools",
  soroswap: "Soroswap",
  aquarius: "Aquarius",
  phoenix: "Phoenix",
  comet: "Comet",
};

function bps(value: number): string {
  return `${value.toFixed(1)} bps`;
}

function venues(ids: string[]): string {
  return ids.map((id) => VENUE_LABELS[id] ?? id).join(", ");
}

function amount(value: string): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return value;
  return number.toLocaleString("en-US", { maximumFractionDigits: Math.abs(number) >= 1 ? 2 : 7 });
}

/** Keeps template text inside the schema's length limits however long the venue lists get. */
function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 3).trimEnd()}...`;
}

function code(assetId: string): string {
  return assetId.toUpperCase();
}

function confidence(input: RouteExplainerInput): RouteExplanation["confidence"] {
  const closest = Math.min(...input.alternatives.map((alt) => alt.shortfallBps), Number.POSITIVE_INFINITY);
  if (input.chosen.warnings.length > 0 || closest < 5) return "low";
  if (closest > 25) return "high";
  return "medium";
}

/**
 * Deterministic explanation built only from route data. Used whenever a model
 * is unavailable or returns invalid output, so the panel always has content.
 */
export function buildRouteExplanationTemplate(input: RouteExplainerInput): RouteExplanation {
  const { chosen } = input;
  const venueList = venues(chosen.venues);
  const closest = input.alternatives.reduce<RouteExplainerInput["alternatives"][number] | null>(
    (best, alt) => (best === null || alt.shortfallBps < best.shortfallBps ? alt : best),
    null,
  );

  const shape = chosen.isSplit
    ? `splits the order across ${chosen.legs.length} legs`
    : chosen.hopCount > 1
      ? `routes through ${chosen.hopCount} hops`
      : "fills in a single hop";

  const summary =
    `This route ${shape} on ${venueList} and returns ${amount(chosen.amountOut)} ${code(input.pair.to)} ` +
    `for ${amount(input.amountIn)} ${code(input.pair.from)}, with ${bps(chosen.priceImpactBps)} price impact ` +
    `and ${bps(chosen.feeBps)} in fees.`;

  const reasons: RouteExplanation["reasons"] = [
    {
      title: "Highest output after costs",
      detail: closest
        ? `It returns the most ${code(input.pair.to)} of the routes compared. The next best (${venues(closest.venues)}) is ${bps(closest.shortfallBps)} behind.`
        : `It was the only route found for this pair and size.`,
    },
    {
      title: chosen.isSplit ? "Split reduces price impact" : "Price impact stays contained",
      detail: chosen.isSplit
        ? `Sending ${chosen.legs.map((leg) => `${leg.sharePct}%`).join(" and ")} down separate legs keeps each pool's impact lower than one venue taking the full size.`
        : `Impact of ${bps(chosen.priceImpactBps)} reflects the depth available on ${venueList} at this size.`,
    },
  ];

  if (closest && closest.feeBps > chosen.feeBps) {
    reasons.push({
      title: "Lower fees than the runner-up",
      detail: `Fees are ${bps(chosen.feeBps)} against ${bps(closest.feeBps)} on the next best route.`,
    });
  }

  const risks = chosen.warnings
    .map((warning) => WARNING_TEXT[warning])
    .filter((text): text is string => Boolean(text))
    .slice(0, 3);

  return {
    summary: clip(summary, 420),
    reasons: reasons.slice(0, 4).map((reason) => ({ title: reason.title, detail: clip(reason.detail, 280) })),
    risks,
    confidence: confidence(input),
  };
}
