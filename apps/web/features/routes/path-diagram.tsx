import { Fragment } from "react";
import type { Asset, RouteCandidate } from "@tidemind/schemas";
import { assetCode, venueColor, venueName } from "@/lib/assets";
import { formatAmount, formatPct } from "@/lib/format";

function AssetNode({ code, amount }: { code: string; amount?: string }) {
  return (
    <span className="inline-flex shrink-0 flex-col items-center rounded-md border border-line-strong bg-ink-800 px-2.5 py-1.5 text-center">
      <span className="text-xs font-medium text-fg">{code}</span>
      {amount ? <span className="num text-2xs text-fg-faint">{formatAmount(amount)}</span> : null}
    </span>
  );
}

function VenueEdge({ venueId }: { venueId: string }) {
  return (
    <span className="relative flex min-w-[88px] flex-1 items-center" aria-hidden>
      <span className="h-px flex-1 bg-line-strong" />
      <span
        className="mx-1 rounded-xs border px-1.5 py-0.5 text-2xs whitespace-nowrap text-fg"
        style={{ borderColor: venueColor(venueId), background: "var(--color-ink-900)" }}
      >
        {venueName(venueId)}
      </span>
      <span className="h-px flex-1 bg-line-strong" />
      <span className="-ml-1 size-0 border-y-[3px] border-l-[5px] border-y-transparent border-l-white/25" />
    </span>
  );
}

/**
 * Route visualization: one lane per leg, showing share, venues and every
 * intermediate asset. The text alternative lists the same path for screen readers.
 */
export function PathDiagram({ route, assets }: { route: RouteCandidate; assets: readonly Asset[] }) {
  const description = route.legs
    .map((leg) => {
      const steps = leg.hops.map((hop) => `${assetCode(hop.assetIn, assets)} via ${venueName(hop.venueId)} to ${assetCode(hop.assetOut, assets)}`);
      return `${formatPct(leg.share * 100, 0)}: ${steps.join(", then ")}`;
    })
    .join("; ");

  return (
    <figure>
      <figcaption className="sr-only">{description}</figcaption>
      <div aria-hidden className="space-y-2">
        {route.legs.map((leg, index) => (
          <div key={index} className="flex items-center gap-1 overflow-x-auto rounded-md border border-line bg-ink-900/60 p-2">
            <span className="num mr-1 w-11 shrink-0 text-right text-xs text-accent-strong">{formatPct(leg.share * 100, 0)}</span>
            {leg.hops.map((hop, hopIndex) => (
              <Fragment key={`${hop.poolId}-${hopIndex}`}>
                <AssetNode code={assetCode(hop.assetIn, assets)} amount={hopIndex === 0 ? hop.amountIn : undefined} />
                <VenueEdge venueId={hop.venueId} />
              </Fragment>
            ))}
            <AssetNode code={assetCode(leg.hops.at(-1)?.assetOut ?? "", assets)} amount={leg.amountOut} />
          </div>
        ))}
      </div>
    </figure>
  );
}
