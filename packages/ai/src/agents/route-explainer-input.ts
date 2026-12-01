import type { LabelValue, RouteCandidate, RouteExplainerInput, RouteQuote } from "@tidemind/schemas";

function legPath(leg: RouteCandidate["legs"][number]): string[] {
  const first = leg.hops[0];
  return first ? [first.assetIn, ...leg.hops.map((hop) => hop.assetOut)] : [];
}

/**
 * Reduces a quote to the public market data a model needs. The quote schema
 * has no wallet or user fields, and this function copies fields explicitly,
 * so nothing else can leak into a prompt.
 */
export function toExplainerInput(quote: RouteQuote, selectedRouteId: string): RouteExplainerInput {
  const chosen = quote.routes.find((route) => route.id === selectedRouteId);
  if (!chosen) throw new Error(`Route ${selectedRouteId} is not in the quote`);

  return {
    pair: { from: quote.request.from, to: quote.request.to },
    amountIn: quote.request.amount,
    midPrice: quote.midPrice,
    chosen: {
      amountOut: chosen.amountOut,
      priceImpactBps: chosen.priceImpactBps,
      feeBps: chosen.feeBps,
      venues: chosen.venues,
      hopCount: chosen.hopCount,
      isSplit: chosen.isSplit,
      warnings: chosen.warnings,
      legs: chosen.legs.map((leg) => ({
        sharePct: Math.round(leg.share * 1000) / 10,
        path: legPath(leg),
        venues: [...new Set(leg.hops.map((hop) => hop.venueId))],
      })),
    },
    alternatives: quote.routes
      .filter((route) => route.id !== selectedRouteId)
      .slice(0, 4)
      .map((route) => ({
        venues: route.venues,
        shortfallBps: route.shortfallBps,
        priceImpactBps: route.priceImpactBps,
        feeBps: route.feeBps,
      })),
  };
}

export function describeInputs(input: RouteExplainerInput): LabelValue[] {
  const best = input.alternatives.reduce<number | null>(
    (min, alt) => (min === null || alt.shortfallBps < min ? alt.shortfallBps : min),
    null,
  );
  return [
    { label: "Pair", value: `${input.pair.from} to ${input.pair.to}` },
    { label: "Amount in", value: input.amountIn },
    { label: "Expected out", value: input.chosen.amountOut },
    { label: "Price impact", value: `${input.chosen.priceImpactBps.toFixed(1)} bps` },
    { label: "Fees", value: `${input.chosen.feeBps.toFixed(1)} bps` },
    { label: "Venues", value: input.chosen.venues.join(", ") },
    { label: "Legs", value: String(input.chosen.legs.length) },
    {
      label: "Alternatives compared",
      value: best === null ? "none" : `${input.alternatives.length}, closest ${best.toFixed(1)} bps behind`,
    },
  ];
}
