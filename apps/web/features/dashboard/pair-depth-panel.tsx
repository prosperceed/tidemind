"use client";

import { DepthChart } from "@/components/charts/depth-chart";
import { StackedBar } from "@/components/charts/stacked-bar";
import { ApiErrorState } from "@/components/states/api-error";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiQuery } from "@/lib/api/use-api";
import { pairLabel, venueColor, venueName } from "@/lib/assets";
import { formatPrice, formatUsd } from "@/lib/format";
import { t } from "@/lib/i18n";

export function PairDepthPanel({ pairId }: { pairId: string }) {
  const depth = useApiQuery("marketDepth", { pair: pairId });
  const label = pairLabel(pairId);

  return (
    <Panel
      title={`${t("dashboard.depthCurve")}: ${label}`}
      description={t("dashboard.depthCurveHint")}
      actions={depth.data ? <span className="num text-2xs text-fg-faint">mid {formatPrice(depth.data.midPrice)}</span> : null}
    >
      {depth.status === "error" && !depth.data ? (
        <ApiErrorState error={depth.error} onRetry={depth.refetch} compact />
      ) : !depth.data || depth.data.pairId !== pairId ? (
        <div aria-busy="true">
          <Skeleton className="h-[200px]" />
          <Skeleton className="mt-4 h-2" />
        </div>
      ) : (
        <>
          <DepthChart
            height={200}
            bids={depth.data.bids}
            asks={depth.data.asks}
            bidLabel={t("dashboard.bids")}
            askLabel={t("dashboard.asks")}
            summary={`${t("dashboard.depthCurve")} ${label}`}
          />
          <StackedBar
            className="mt-4"
            label={`${label} ${t("dashboard.depth")}`}
            showLegend
            formatValue={(value) => formatUsd(value)}
            segments={depth.data.byVenue.map((venue) => ({
              id: venue.venueId,
              label: venueName(venue.venueId),
              value: venue.depthUsd,
              color: venueColor(venue.venueId),
            }))}
          />
        </>
      )}
    </Panel>
  );
}
