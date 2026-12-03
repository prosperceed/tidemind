"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BellRing, CircleCheck } from "lucide-react";
import type { Alert, LiquidityGap, MarketOverview, PairHealth, PairHealthStatus } from "@tidemind/schemas";
import { Sparkline } from "@/components/charts/sparkline";
import { StackedBar } from "@/components/charts/stacked-bar";
import { ApiErrorState } from "@/components/states/api-error";
import { StatusMessage } from "@/components/states/status-message";
import { Badge, type Tone } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/relative-time";
import { SkeletonRows, Skeleton } from "@/components/ui/skeleton";
import { Stat, StatCell, StatGrid } from "@/components/ui/stat";
import { useApiQuery } from "@/lib/api/use-api";
import { pairLabel, venueColor, venueName } from "@/lib/assets";
import { cn } from "@/lib/cn";
import { formatBps, formatUsd } from "@/lib/format";
import { t } from "@/lib/i18n";
import { SeverityBadge } from "@/features/shared/severity";
import { StaleError } from "@/features/shared/stale-error";
import { ViewToolbar } from "@/features/shared/view-toolbar";
import { PairDepthPanel } from "./pair-depth-panel";

const STATUS_TONE: Record<PairHealthStatus, Tone> = { healthy: "positive", thin: "warning", critical: "negative" };

export function DashboardView() {
  const overview = useApiQuery("marketOverview");
  const [selected, setSelected] = useState<string | null>(null);

  if (!overview.data) {
    if (overview.status === "error") {
      return <ApiErrorState error={overview.error} onRetry={overview.refetch} />;
    }
    return <DashboardSkeleton />;
  }

  const data = overview.data;
  const selectedPair = selected ?? data.pairs[0]?.pairId ?? null;

  return (
    <div aria-busy={overview.status === "loading"}>
      <ViewToolbar meta={overview.meta} loading={overview.status === "loading"} onRefresh={overview.refetch} />
      {overview.status === "error" ? <StaleError error={overview.error} onRetry={overview.refetch} /> : null}

      <Totals data={data} />

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title={t("dashboard.depthByPair")} description={t("dashboard.depthByPairHint")} className="xl:col-span-2" bodyClassName="p-0">
          <PairTable pairs={data.pairs} selected={selectedPair} onSelect={setSelected} />
        </Panel>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <HealthPanel data={data} />
          {selectedPair ? <PairDepthPanel pairId={selectedPair} /> : null}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <GapsPanel gaps={data.topGaps} />
        <AlertsPanel alerts={data.recentAlerts} />
      </div>
    </div>
  );
}

function Totals({ data }: { data: MarketOverview }) {
  return (
    <StatGrid>
      <StatCell>
        <Stat label={t("dashboard.trackedPairs")} value={data.totals.trackedPairs} hint={`${data.totals.venues} venues`} />
      </StatCell>
      <StatCell>
        <Stat label={t("dashboard.totalDepth")} value={formatUsd(data.totals.depthUsd2pct)} />
      </StatCell>
      <StatCell>
        <Stat label={t("dashboard.medianSpread")} value={formatBps(data.totals.medianSpreadBps)} />
      </StatCell>
      <StatCell>
        <Stat
          label={t("dashboard.needsLiquidity")}
          value={`${data.totals.thinPairs} / ${data.totals.trackedPairs}`}
          tone={data.totals.thinPairs > 0 ? "warning" : "default"}
        />
      </StatCell>
    </StatGrid>
  );
}

function PairTable({ pairs, selected, onSelect }: { pairs: PairHealth[]; selected: string | null; onSelect: (id: string) => void }) {
  const maxDepth = Math.max(...pairs.map((pair) => pair.depthUsd2pct), 1);
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <caption className="sr-only">{t("dashboard.depthByPair")}</caption>
        <thead>
          <tr className="border-b border-line text-2xs text-fg-faint">
            <th scope="col" className="px-4 py-2.5 font-medium">{t("dashboard.pair")}</th>
            <th scope="col" className="w-[38%] px-4 py-2.5 font-medium">{t("dashboard.depth")}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">{t("dashboard.spread")}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">{t("dashboard.score")}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">{t("dashboard.trend")}</th>
          </tr>
        </thead>
        <tbody>
          {pairs.map((pair) => {
            const active = pair.pairId === selected;
            return (
              <tr key={pair.pairId} className={cn("border-b border-line last:border-0 transition-colors", active ? "bg-accent-soft/50" : "hover:bg-white/[0.02]")}>
                <th scope="row" className="px-4 py-2.5 font-normal">
                  <button
                    type="button"
                    onClick={() => onSelect(pair.pairId)}
                    aria-pressed={active}
                    className="flex items-center gap-2 rounded-xs text-left font-medium text-fg hover:text-accent-strong"
                  >
                    <span className={cn("h-4 w-0.5 rounded-full", active ? "bg-accent" : "bg-transparent")} aria-hidden />
                    {pairLabel(pair.pairId)}
                    <span className="text-2xs font-normal text-fg-faint">{pair.venueCount}v</span>
                  </button>
                </th>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <span className="num w-16 shrink-0 text-right text-xs text-fg">{formatUsd(pair.depthUsd2pct)}</span>
                    <StackedBar
                      className="flex-1"
                      max={maxDepth}
                      label={`${pairLabel(pair.pairId)} ${t("dashboard.depth")}`}
                      formatValue={(value) => formatUsd(value)}
                      segments={pair.depthByVenue.map((venue) => ({
                        id: venue.venueId,
                        label: venueName(venue.venueId),
                        value: venue.depthUsd,
                        color: venueColor(venue.venueId),
                      }))}
                    />
                  </div>
                </td>
                <td className="num px-4 py-2.5 text-right text-xs text-fg-muted">{formatBps(pair.spreadBps)}</td>
                <td className="px-4 py-2.5 text-right">
                  <Badge tone={STATUS_TONE[pair.status]} title={t(`dashboard.${pair.status}`)}>
                    <span className="num">{pair.healthScore.toFixed(0)}</span>
                    <span className="sr-only">{t(`dashboard.${pair.status}`)}</span>
                  </Badge>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex justify-end">
                    <Sparkline values={pair.depthTrend} label={`${pairLabel(pair.pairId)} ${t("dashboard.trend")}`} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function HealthPanel({ data }: { data: MarketOverview }) {
  const { healthy, thin, critical } = data.healthDistribution;
  return (
    <Panel title={t("dashboard.healthTitle")}>
      <StackedBar
        label={t("dashboard.healthTitle")}
        showLegend
        segments={[
          { id: "healthy", label: t("dashboard.healthy"), value: healthy, color: "var(--color-positive)" },
          { id: "thin", label: t("dashboard.thin"), value: thin, color: "var(--color-warning)" },
          { id: "critical", label: t("dashboard.critical"), value: critical, color: "var(--color-negative)" },
        ]}
      />
    </Panel>
  );
}

function GapsPanel({ gaps }: { gaps: LiquidityGap[] }) {
  return (
    <Panel
      title={t("dashboard.topGaps")}
      actions={
        <Link href="/insights" className="inline-flex items-center gap-1 rounded-xs text-xs text-fg-muted hover:text-fg">
          {t("dashboard.viewInsights")}
          <ArrowRight aria-hidden className="size-3" />
        </Link>
      }
      bodyClassName="p-0"
    >
      {gaps.length === 0 ? (
        <StatusMessage icon={CircleCheck} title={t("dashboard.noGaps")} compact />
      ) : (
        <ul className="divide-y divide-line">
          {gaps.map((gap) => (
            <li key={gap.id} className="flex items-center gap-3 px-4 py-3">
              <SeverityBadge severity={gap.severity} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-fg">{pairLabel(gap.pairId)}</p>
                <p className="text-2xs text-fg-faint">{gap.metric.label}</p>
              </div>
              <span className="num text-sm text-fg">
                {gap.metric.unit === "usd" ? formatUsd(gap.metric.value) : `${gap.metric.value} ${gap.metric.unit}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function AlertsPanel({ alerts }: { alerts: Alert[] }) {
  return (
    <Panel title={t("dashboard.recentAlerts")} bodyClassName="p-0">
      {alerts.length === 0 ? (
        <StatusMessage icon={BellRing} title={t("dashboard.noAlerts")} compact />
      ) : (
        <ul className="divide-y divide-line">
          {alerts.map((alert) => (
            <li key={alert.id} className="flex items-start gap-3 px-4 py-3">
              <SeverityBadge severity={alert.severity} />
              <p className="min-w-0 flex-1 text-sm leading-snug text-fg-muted">{alert.title}</p>
              <RelativeTime iso={alert.detectedAt} className="num shrink-0 text-2xs text-fg-faint" />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label={t("common.loading")}>
      <Skeleton className="mb-4 h-5 w-40" />
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-[74px] rounded-none" />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="surface rounded-lg p-4 xl:col-span-2">
          <SkeletonRows rows={9} />
        </div>
        <div className="surface rounded-lg p-4">
          <SkeletonRows rows={6} />
        </div>
      </div>
    </div>
  );
}
