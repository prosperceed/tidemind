"use client";

import { useId, useState, type FormEvent } from "react";
import { History, Play } from "lucide-react";
import { BacktestConfigSchema, type BacktestConfig, type BacktestResult, type DataSource } from "@tidemind/schemas";
import { ChartLegend, LineChart } from "@/components/charts/line-chart";
import { StackedBar } from "@/components/charts/stacked-bar";
import { ApiErrorState } from "@/components/states/api-error";
import { DataSourceBadge } from "@/components/states/data-source-badge";
import { StatusMessage } from "@/components/states/status-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Stat, StatCell, StatGrid } from "@/components/ui/stat";
import { useApiAction, useApiQuery } from "@/lib/api/use-api";
import { venueColor, venueName } from "@/lib/assets";
import { formatBps, formatDate, formatPct, formatSignedUsd, formatTime, formatUsd } from "@/lib/format";
import { t } from "@/lib/i18n";

const DEFAULT_CONFIG: BacktestConfig = {
  strategy: "best-route",
  from: "xlm",
  to: "usdc",
  notionalUsd: 50_000,
  interval: "4h",
  days: 14,
  slippageBps: 50,
  baselineVenueId: "classic-pools",
};

export function SimulatorView() {
  const id = useId();
  const assets = useApiQuery("assets");
  const venues = useApiQuery("venues");
  const backtest = useApiAction("runBacktest");
  const [config, setConfig] = useState<BacktestConfig>(DEFAULT_CONFIG);
  const [notional, setNotional] = useState(String(DEFAULT_CONFIG.notionalUsd));
  const [days, setDays] = useState(String(DEFAULT_CONFIG.days));

  const candidate = { ...config, notionalUsd: Number(notional), days: Number(days) };
  const validation = BacktestConfigSchema.safeParse(candidate);
  const fieldError = (path: "to" | "notionalUsd" | "days") =>
    !validation.success && validation.error.issues.some((issue) => issue.path[0] === path) ? t(`simulator.errors.${path}`) : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (validation.success) void backtest.run(validation.data);
  };

  const set = <K extends keyof BacktestConfig>(key: K, value: BacktestConfig[K]) => setConfig((previous) => ({ ...previous, [key]: value }));

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Panel title={t("simulator.config")} className="lg:sticky lg:top-20">
        <form onSubmit={submit} noValidate className="space-y-4">
          <Segmented
            label={t("simulator.strategy")}
            value={config.strategy}
            onChange={(value) => set("strategy", value)}
            options={[
              { value: "best-route", label: t("simulator.strategies.best-route") },
              { value: "twap-split", label: t("simulator.strategies.twap-split") },
              { value: "single-venue", label: t("simulator.strategies.single-venue") },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field id={`${id}-from`} label={t("routes.from")}>
              <Select id={`${id}-from`} value={config.from} onChange={(event) => set("from", event.target.value)}>
                {assets.data?.items.map((asset) => <option key={asset.id} value={asset.id}>{asset.code}</option>)}
              </Select>
            </Field>
            <Field id={`${id}-to`} label={t("routes.to")} error={fieldError("to")}>
              <Select id={`${id}-to`} value={config.to} onChange={(event) => set("to", event.target.value)} aria-invalid={Boolean(fieldError("to")) || undefined}>
                {assets.data?.items.map((asset) => <option key={asset.id} value={asset.id}>{asset.code}</option>)}
              </Select>
            </Field>
          </div>
          <Field id={`${id}-notional`} label={t("simulator.notional")} error={fieldError("notionalUsd")}>
            <Input id={`${id}-notional`} inputMode="numeric" className="num" value={notional} invalid={Boolean(fieldError("notionalUsd"))} onChange={(event) => setNotional(event.target.value.replace(/[^\d.]/g, ""))} suffix="USD" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id={`${id}-days`} label={t("simulator.days")} error={fieldError("days")}>
              <Input id={`${id}-days`} inputMode="numeric" className="num" value={days} invalid={Boolean(fieldError("days"))} onChange={(event) => setDays(event.target.value.replace(/\D/g, ""))} />
            </Field>
            <Field id={`${id}-baseline`} label={t("simulator.baseline")}>
              <Select id={`${id}-baseline`} value={config.baselineVenueId} onChange={(event) => set("baselineVenueId", event.target.value)}>
                {venues.data?.items.map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}
              </Select>
            </Field>
          </div>
          <Segmented
            label={t("simulator.interval")}
            value={config.interval}
            onChange={(value) => set("interval", value)}
            options={[
              { value: "1h", label: "1h" },
              { value: "4h", label: "4h" },
              { value: "1d", label: "1d" },
            ]}
          />
          <Segmented
            label={t("routes.slippage")}
            value={String(config.slippageBps)}
            onChange={(value) => set("slippageBps", Number(value))}
            options={[10, 50, 100].map((bps) => ({ value: String(bps), label: `${bps / 100}%` }))}
          />
          <Button type="submit" variant="primary" className="w-full" loading={backtest.status === "loading"} disabled={!validation.success} icon={<Play aria-hidden className="size-4" />}>
            {backtest.status === "loading" ? t("simulator.running") : t("simulator.run")}
          </Button>
        </form>
      </Panel>

      <div className="min-w-0" aria-busy={backtest.status === "loading"} aria-live="polite">
        {backtest.status === "idle" ? (
          <Panel title={t("simulator.results")}>
            <StatusMessage icon={History} title={t("simulator.idleTitle")} body={t("simulator.idleBody")} />
          </Panel>
        ) : backtest.status === "error" ? (
          <Panel title={t("simulator.results")}>
            <ApiErrorState error={backtest.error} onRetry={() => validation.success && backtest.run(validation.data)} />
          </Panel>
        ) : !backtest.data ? (
          <Panel title={t("simulator.results")}>
            <SkeletonRows rows={8} />
          </Panel>
        ) : (
          <Results result={backtest.data} source={backtest.meta?.source} dim={backtest.status === "loading"} />
        )}
      </div>
    </div>
  );
}

function Results({ result, source, dim }: { result: BacktestResult; source: DataSource | undefined; dim: boolean }) {
  const { summary } = result;
  const labels = result.series.map((point) => (result.config.interval === "1d" ? formatDate(point.t) : `${formatDate(point.t)} ${formatTime(point.t)}`));
  const strategyLabel = t(`simulator.strategies.${result.config.strategy}`);

  return (
    <div className={dim ? "space-y-4 opacity-60 transition-opacity" : "space-y-4"}>
      <div className="flex flex-wrap items-center gap-2">
        <DataSourceBadge source={source} />
        <Badge tone="neutral">{t("simulator.dataset")}: {result.dataset.source}</Badge>
        <p className="text-2xs text-fg-faint">{result.dataset.description}</p>
      </div>

      <StatGrid>
        <StatCell>
          <Stat label={t("simulator.avgSlippage")} value={formatBps(summary.avgSlippageBps)} hint={`${t("simulator.baselineSlippage")} ${formatBps(summary.baselineAvgSlippageBps)}`} />
        </StatCell>
        <StatCell>
          <Stat label={t("simulator.savings")} value={formatSignedUsd(summary.savingsUsd)} tone={summary.savingsUsd >= 0 ? "positive" : "negative"} />
        </StatCell>
        <StatCell>
          <Stat label={t("simulator.worst")} value={formatBps(summary.worstSlippageBps)} />
        </StatCell>
        <StatCell>
          <Stat label={t("simulator.filled")} value={formatPct(summary.filledPct)} hint={`${summary.trades} ${t("simulator.trades").toLowerCase()} · ${t("simulator.feesPaid").toLowerCase()} ${formatUsd(summary.feesUsd)}`} />
        </StatCell>
      </StatGrid>

      <Panel
        title={t("simulator.slippageChart")}
        actions={
          <ChartLegend
            series={[
              { id: "strategy", label: strategyLabel, color: "var(--color-accent-strong)" },
              { id: "baseline", label: `${t("simulator.baselineSeries")}: ${venueName(result.config.baselineVenueId)}`, color: "var(--color-fg-faint)", dashed: true },
            ]}
          />
        }
      >
        <LineChart
          summary={`${t("simulator.slippageChart")}, ${strategyLabel} versus baseline`}
          xLabels={labels}
          formatY={(value) => formatBps(value, 0)}
          series={[
            { id: "baseline", label: t("simulator.baselineSeries"), color: "var(--color-fg-faint)", dashed: true, values: result.series.map((point) => point.baselineSlippageBps) },
            { id: "strategy", label: strategyLabel, color: "var(--color-accent-strong)", values: result.series.map((point) => point.slippageBps) },
          ]}
        />
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title={t("simulator.savingsChart")}>
          <LineChart
            height={180}
            includeZero
            summary={t("simulator.savingsChart")}
            xLabels={labels}
            formatY={(value) => formatUsd(value)}
            series={[{ id: "savings", label: t("simulator.savings"), color: "var(--color-positive)", area: true, values: result.series.map((point) => point.cumulativeSavingsUsd) }]}
          />
        </Panel>
        <Panel title={t("simulator.venueShare")}>
          <StackedBar
            label={t("simulator.venueShare")}
            showLegend
            formatValue={(value) => formatPct(value * 100, 0)}
            segments={result.venueShare.map((share) => ({ id: share.venueId, label: venueName(share.venueId), value: share.share, color: venueColor(share.venueId) }))}
          />
        </Panel>
      </div>
    </div>
  );
}
