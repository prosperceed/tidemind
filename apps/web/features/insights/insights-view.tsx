"use client";

import { useId, useState } from "react";
import { FileText, Radar } from "lucide-react";
import type { Insight, InsightKind, Severity } from "@tidemind/schemas";
import { ApiErrorState } from "@/components/states/api-error";
import { StatusMessage } from "@/components/states/status-message";
import { Badge } from "@/components/ui/badge";
import { Field, Select } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { RelativeTime } from "@/components/ui/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiQuery } from "@/lib/api/use-api";
import { pairLabel, venueName } from "@/lib/assets";
import { formatTime } from "@/lib/format";
import { t } from "@/lib/i18n";
import { SeverityBadge } from "@/features/shared/severity";
import { StaleError } from "@/features/shared/stale-error";
import { ViewToolbar } from "@/features/shared/view-toolbar";

const KINDS: InsightKind[] = ["liquidity-gap", "anomaly", "manipulation-risk", "depth-forecast"];

export function InsightsView() {
  const id = useId();
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [kind, setKind] = useState<InsightKind | "">("");
  const insights = useApiQuery("insights", {
    severity: severity === "all" ? undefined : severity,
    kind: kind || undefined,
  });
  const counts = insights.data?.counts;

  return (
    <div>
      <ViewToolbar meta={insights.meta} loading={insights.status === "loading"} onRefresh={insights.refetch}>
        {insights.data ? (
          <span className="num text-2xs text-fg-faint">
            {t("insights.refreshed", { time: formatTime(insights.data.refreshedAt) })}, {t("insights.nextRefresh", { time: formatTime(insights.data.nextRefreshAt) })}
          </span>
        ) : null}
      </ViewToolbar>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Segmented
          label={t("insights.severity")}
          value={severity}
          onChange={setSeverity}
          options={[
            { value: "all", label: t("common.all") },
            { value: "high", label: t("insights.severities.high") },
            { value: "medium", label: t("insights.severities.medium") },
            { value: "low", label: t("insights.severities.low") },
          ]}
        />
        <Field id={`${id}-kind`} label={t("insights.kind")} className="w-52">
          <Select id={`${id}-kind`} value={kind} onChange={(event) => setKind(event.target.value as InsightKind | "")}>
            <option value="">{t("common.all")}</option>
            {KINDS.map((value) => (
              <option key={value} value={value}>
                {t(`insights.kinds.${value}`)}
              </option>
            ))}
          </Select>
        </Field>
        {counts ? (
          <dl className="ml-auto flex gap-4 text-2xs">
            {(["high", "medium", "low"] as const).map((level) => (
              <div key={level} className="flex items-center gap-1.5">
                <dt className="text-fg-faint">{t(`insights.severities.${level}`)}</dt>
                <dd className="num text-fg">{counts[level]}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>

      {insights.status === "error" && insights.data ? <StaleError error={insights.error} onRetry={insights.refetch} /> : null}

      {!insights.data ? (
        insights.status === "error" ? (
          <ApiErrorState error={insights.error} onRetry={insights.refetch} />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2" aria-busy="true">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-52 rounded-lg" />
            ))}
          </div>
        )
      ) : insights.data.items.length === 0 ? (
        <div className="surface rounded-lg">
          <StatusMessage icon={Radar} title={t("insights.emptyTitle")} body={t("insights.emptyBody")} />
        </div>
      ) : (
        <ul className={insights.status === "loading" ? "grid gap-3 opacity-60 lg:grid-cols-2" : "grid gap-3 lg:grid-cols-2"}>
          {insights.data.items.map((insight) => (
            <InsightCard key={insight.id} insight={insight} />
          ))}
        </ul>
      )}
    </div>
  );
}

function InsightCard({ insight }: { insight: Insight }) {
  const template = insight.text.origin === "template";
  return (
    <li className="surface flex flex-col rounded-lg">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
        <SeverityBadge severity={insight.severity} />
        <Badge tone="neutral">{t(`insights.kinds.${insight.kind}`)}</Badge>
        <span className="text-xs font-medium text-fg">{pairLabel(insight.pairId)}</span>
        <RelativeTime iso={insight.detectedAt} className="num ml-auto text-2xs text-fg-faint" />
      </div>
      <div className="flex-1 px-4 py-3">
        <h3 className="text-sm font-medium text-fg">{insight.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">{insight.body}</p>
        <p className="mt-2 flex items-center gap-1.5 text-2xs text-fg-faint" title={template ? t("insights.templateHint") : undefined}>
          <FileText aria-hidden className="size-3" />
          {template ? t("insights.templateText") : `${t("ai.generated")} · ${insight.text.provider}`}
          <span className="sr-only">. {t("insights.templateHint")}</span>
        </p>
      </div>
      <div className="border-t border-line px-4 py-2.5">
        <h4 className="sr-only">{t("insights.signals")}</h4>
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-2xs">
          {insight.signals.map((signal) => (
            <div key={signal.label} className="flex gap-1.5">
              <dt className="text-fg-faint">{signal.label}</dt>
              <dd className="num text-fg-muted">{signal.label === "Venues" ? signal.value.split(", ").map(venueName).join(", ") : signal.value}</dd>
            </div>
          ))}
        </dl>
        <p className="num mt-1.5 text-2xs text-fg-faint">{t("insights.detector", { id: insight.detector.id, version: insight.detector.version })}</p>
      </div>
    </li>
  );
}
