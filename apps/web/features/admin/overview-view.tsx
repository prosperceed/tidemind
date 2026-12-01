"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleAlert } from "lucide-react";
import { ApiErrorState } from "@/components/states/api-error";
import { StatusMessage } from "@/components/states/status-message";
import { StackedBar } from "@/components/charts/stacked-bar";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Stat, StatCell, StatGrid } from "@/components/ui/stat";
import { PageHeader } from "@/components/layout/page-header";
import { useApiQuery } from "@/lib/api/use-api";
import { t } from "@/lib/i18n";
import { AuditList } from "./audit-list";
import { useAdminSession } from "./session-provider";

export function OverviewView() {
  const overview = useApiQuery("adminOverview");
  const { handleError } = useAdminSession();
  useEffect(() => {
    if (overview.error) handleError(overview.error);
  }, [handleError, overview.error]);

  const data = overview.data;
  return (
    <>
      <PageHeader title={t("admin.overview.title")} description={t("admin.overview.description")} />
      {!data ? (
        overview.status === "error" ? (
          <ApiErrorState error={overview.error} onRetry={overview.refetch} />
        ) : (
          <SkeletonRows rows={8} />
        )
      ) : (
        <div className="space-y-4">
          <StatGrid>
            <StatCell>
              <Stat
                label={t("admin.overview.database")}
                value={data.database.reachable ? t("admin.overview.reachable") : t("admin.overview.unreachable")}
                tone={data.database.reachable ? "positive" : "negative"}
                hint={data.database.latencyMs !== null ? `${data.database.latencyMs} ms · ${data.storage}` : data.storage}
              />
            </StatCell>
            <StatCell>
              <Stat
                label={t("admin.overview.venues")}
                value={`${data.venues.active} / ${data.venues.active + data.venues.degraded + data.venues.offline}`}
                tone={data.venues.offline > 0 ? "warning" : "default"}
                hint={t("admin.overview.venuesHint", data.venues)}
              />
            </StatCell>
            <StatCell>
              <Stat
                label={t("admin.overview.modelCalls")}
                value={data.ai.modelCallsEnabled ? t("admin.overview.on") : t("admin.overview.paused")}
                tone={data.ai.modelCallsEnabled ? "positive" : "warning"}
                hint={data.ai.chain.join(" → ")}
              />
            </StatCell>
            <StatCell>
              <Stat
                label={t("admin.overview.admins")}
                value={data.admins.active}
                hint={t("admin.overview.adminsHint", { disabled: data.admins.disabled })}
              />
            </StatCell>
          </StatGrid>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="space-y-4">
              <Panel title={t("admin.overview.services")} bodyClassName="p-0">
                <dl className="divide-y divide-line text-xs">
                  {[
                    [t("admin.overview.dataSource"), <Badge key="ds" tone={data.dataSource === "live" ? "positive" : "warning"}>{data.dataSource}</Badge>],
                    [t("admin.overview.storage"), data.storage],
                    [t("admin.overview.providerChain"), data.ai.chain.join(" → ")],
                    [t("admin.overview.cacheEntries"), String(data.ai.cacheEntries)],
                    [t("admin.overview.overridden", { count: data.venues.overridden }), data.venues.overridden > 0 ? <CircleAlert key="o" aria-hidden className="size-3.5 text-warning" /> : <CheckCircle2 key="o" aria-hidden className="size-3.5 text-positive" />],
                    [t("admin.overview.version"), data.version],
                  ].map(([label, value], index) => (
                    <div key={index} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <dt className="text-fg-faint">{label}</dt>
                      <dd className="num text-right text-fg-muted">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
              <Panel title={t("admin.overview.aiRequests")}>
                <StackedBar
                  label={t("admin.overview.aiRequests")}
                  showLegend
                  segments={[
                    { id: "model", label: t("admin.ai.origins.model"), value: data.ai.requests24h.model, color: "var(--color-series-3)" },
                    { id: "cache", label: t("admin.ai.origins.cache"), value: data.ai.requests24h.cache, color: "var(--color-series-4)" },
                    { id: "fallback", label: t("admin.ai.origins.fallback"), value: data.ai.requests24h.fallback, color: "var(--color-series-5)" },
                  ]}
                />
              </Panel>
            </div>
            <Panel
              title={t("admin.overview.recentActivity")}
              bodyClassName="p-0"
              actions={
                <Link href="/admin/audit" className="inline-flex items-center gap-1 rounded-xs text-xs text-fg-muted hover:text-fg">
                  {t("admin.overview.viewAudit")}
                  <ArrowRight aria-hidden className="size-3" />
                </Link>
              }
            >
              {data.recentActivity.length === 0 ? (
                <StatusMessage icon={CheckCircle2} title={t("admin.overview.noActivity")} compact />
              ) : (
                <AuditList entries={data.recentActivity} compact />
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
