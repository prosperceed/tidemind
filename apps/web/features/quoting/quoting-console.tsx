"use client";

import { useEffect, useState, type FormEvent } from "react";
import { OctagonX, Play, ShieldCheck } from "lucide-react";
import {
  QuotingSimulationRequestSchema,
  type QuotingSimulation,
  type QuotingSimulationRequest,
  type QuotingState,
} from "@tidemind/schemas";
import { ChartLegend, LineChart } from "@/components/charts/line-chart";
import { Meter } from "@/components/charts/stacked-bar";
import { ApiErrorState } from "@/components/states/api-error";
import { DataSourceBadge } from "@/components/states/data-source-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Stat, StatCell, StatGrid } from "@/components/ui/stat";
import { useApiAction, useApiQuery } from "@/lib/api/use-api";
import { formatBps, formatPct, formatPrice, formatSignedUsd, formatTime, formatUsd } from "@/lib/format";
import { t } from "@/lib/i18n";
import { LimitsForm, StrategyForm, type FieldErrors, type LimitsDraft, type StrategyDraft } from "./quoting-form";

function toDrafts(request: QuotingSimulationRequest): { strategy: StrategyDraft; limits: LimitsDraft } {
  const { strategy, limits } = request;
  return {
    strategy: {
      strategyId: strategy.strategyId,
      pairId: strategy.pairId,
      baseSpreadBps: String(strategy.baseSpreadBps),
      levels: String(strategy.levels),
      levelSpacingBps: String(strategy.levelSpacingBps),
      orderSizeUsd: String(strategy.orderSizeUsd),
      skewFactor: String(strategy.skewFactor),
    },
    limits: {
      maxInventoryUsd: String(limits.maxInventoryUsd),
      maxSkewPct: String(limits.maxSkewPct),
      maxDailyLossUsd: String(limits.maxDailyLossUsd),
      maxOrderUsd: String(limits.maxOrderUsd),
      minSpreadBps: String(limits.minSpreadBps),
      maxSpreadBps: String(limits.maxSpreadBps),
      killSwitch: limits.killSwitch,
    },
  };
}

function parseDrafts(strategy: StrategyDraft, limits: LimitsDraft) {
  const num = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));
  return QuotingSimulationRequestSchema.safeParse({
    strategy: {
      strategyId: strategy.strategyId,
      pairId: strategy.pairId,
      baseSpreadBps: num(strategy.baseSpreadBps),
      levels: num(strategy.levels),
      levelSpacingBps: num(strategy.levelSpacingBps),
      orderSizeUsd: num(strategy.orderSizeUsd),
      skewFactor: num(strategy.skewFactor),
    },
    limits: {
      maxInventoryUsd: num(limits.maxInventoryUsd),
      maxSkewPct: num(limits.maxSkewPct),
      maxDailyLossUsd: num(limits.maxDailyLossUsd),
      maxOrderUsd: num(limits.maxOrderUsd),
      minSpreadBps: num(limits.minSpreadBps),
      maxSpreadBps: num(limits.maxSpreadBps),
      killSwitch: limits.killSwitch,
    },
  });
}

export function QuotingConsole() {
  const state = useApiQuery("quotingState");

  return (
    <div className="space-y-4">
      <div role="note" className="flex items-start gap-3 rounded-lg border border-accent-line bg-accent-soft px-4 py-3">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-strong" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-fg">{t("common.simulationOnly")}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">{t("quoting.banner")}</p>
        </div>
        <DataSourceBadge source={state.meta?.source} />
      </div>

      {state.data ? (
        <Console state={state.data} />
      ) : state.status === "error" ? (
        <ApiErrorState error={state.error} onRetry={state.refetch} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
          <div className="surface rounded-lg p-4"><SkeletonRows rows={10} /></div>
          <div className="surface rounded-lg p-4"><SkeletonRows rows={8} /></div>
        </div>
      )}
    </div>
  );
}

function Console({ state }: { state: QuotingState }) {
  const simulation = useApiAction("quotingSimulate");
  const initial = toDrafts(state.defaults);
  const [strategy, setStrategy] = useState(initial.strategy);
  const [limits, setLimits] = useState(initial.limits);
  const [touched, setTouched] = useState(false);
  const { run } = simulation;

  useEffect(() => {
    void run(state.defaults);
  }, [run, state.defaults]);

  const parsed = parseDrafts(strategy, limits);
  const errors: FieldErrors = {};
  if (!parsed.success && touched) {
    for (const issue of parsed.error.issues) errors[issue.path.join(".")] ??= issue.message;
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (parsed.success) void run(parsed.data);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <form onSubmit={submit} noValidate className="space-y-4 lg:sticky lg:top-20">
        <Panel title={t("quoting.limits")} description={t("quoting.limitsHint")} className="border-accent-line/60">
          <LimitsForm draft={limits} onChange={setLimits} errors={errors} />
        </Panel>
        <Panel title={t("quoting.strategy")}>
          <StrategyForm draft={strategy} onChange={setStrategy} strategies={state.strategies} pairs={state.pairs} errors={errors} />
        </Panel>
        {touched && !parsed.success ? (
          <p role="alert" className="text-2xs text-negative">
            {t("quoting.invalid")}
          </p>
        ) : null}
        <Button type="submit" variant="primary" className="w-full" loading={simulation.status === "loading"} icon={<Play aria-hidden className="size-4" />}>
          {simulation.status === "loading" ? t("quoting.running") : t("quoting.run")}
        </Button>
      </form>

      <div className="min-w-0" aria-live="polite" aria-busy={simulation.status === "loading"}>
        {simulation.status === "error" ? (
          <Panel title={t("quoting.position")}>
            <ApiErrorState error={simulation.error} onRetry={() => parsed.success && run(parsed.data)} />
          </Panel>
        ) : simulation.data ? (
          <Position simulation={simulation.data} dim={simulation.status === "loading"} />
        ) : (
          <Panel title={t("quoting.position")}>
            <SkeletonRows rows={8} />
          </Panel>
        )}
      </div>
    </div>
  );
}

function Position({ simulation, dim }: { simulation: QuotingSimulation; dim: boolean }) {
  const { position } = simulation;
  const bids = position.quotes.filter((quote) => quote.side === "bid");
  const asks = position.quotes.filter((quote) => quote.side === "ask");

  return (
    <div className={dim ? "space-y-4 opacity-60 transition-opacity" : "space-y-4"}>
      {position.halted ? (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-negative/30 bg-negative-soft px-4 py-2.5 text-xs text-negative">
          <OctagonX aria-hidden className="size-4 shrink-0" />
          {t("quoting.halted")}
        </div>
      ) : null}

      <StatGrid>
        <StatCell>
          <Stat label={t("quoting.inventory")} value={formatUsd(position.inventoryUsd, "cents")} />
        </StatCell>
        <StatCell>
          <Stat label={t("quoting.skew")} value={formatPct(position.skewPct)} tone={Math.abs(position.skewPct) > 50 ? "warning" : "default"} />
        </StatCell>
        <StatCell>
          <Stat label={t("quoting.pnl")} value={formatSignedUsd(position.pnlUsd)} tone={position.pnlUsd >= 0 ? "positive" : "negative"} />
        </StatCell>
        <StatCell>
          <Stat label={t("quoting.fills")} value={position.fills24h} hint={`mid ${formatPrice(position.midPrice)}`} />
        </StatCell>
      </StatGrid>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={t("quoting.limitUsage")}>
          <ul className="space-y-3.5">
            {position.limitUsage.map((usage) => {
              const ratio = usage.max > 0 ? usage.used / usage.max : 0;
              const tone = usage.breached ? "negative" : ratio > 0.8 ? "warning" : "accent";
              const label = t(`quoting.limitKeys.${usage.key}`);
              return (
                <li key={usage.key}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-fg-muted">{label}</span>
                    <span className="flex items-center gap-2">
                      {usage.breached ? <Badge tone="negative">{usage.key === "spreadBand" || usage.key === "maxOrderUsd" ? t("quoting.clamped") : t("quoting.breached")}</Badge> : null}
                      <span className="num text-fg">
                        {usage.used.toLocaleString("en-US", { maximumFractionDigits: 1 })} / {usage.max.toLocaleString("en-US")}
                      </span>
                    </span>
                  </div>
                  <Meter value={usage.used} max={usage.max} label={label} tone={tone} />
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title={t("quoting.ladder")} bodyClassName="p-0">
          {position.quotes.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-fg-faint">{t("quoting.noQuotes")}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <caption className="sr-only">{t("quoting.ladder")}</caption>
              <thead>
                <tr className="border-b border-line text-2xs text-fg-faint">
                  <th scope="col" className="px-4 py-2 font-medium">{t("quoting.level")}</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">{t("quoting.bid")}</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">{t("quoting.ask")}</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">{t("venues.spread")}</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">{t("quoting.size")}</th>
                </tr>
              </thead>
              <tbody>
                {bids.map((bid, index) => {
                  const ask = asks[index];
                  return (
                    <tr key={bid.level} className="border-b border-line last:border-0">
                      <th scope="row" className="num px-4 py-2 font-normal text-fg-faint">{bid.level}</th>
                      <td className="num px-4 py-2 text-right text-[color:var(--color-series-4)]">{formatPrice(bid.price)}</td>
                      <td className="num px-4 py-2 text-right text-accent-strong">{ask ? formatPrice(ask.price) : "n/a"}</td>
                      <td className="num px-4 py-2 text-right text-fg-muted">{formatBps(bid.spreadBps, 0)}</td>
                      <td className="num px-4 py-2 text-right text-fg-muted">{formatUsd(bid.sizeUsd)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Panel>
      </div>

      <Panel
        title={t("quoting.pnlChart")}
        actions={
          <ChartLegend
            series={[
              { id: "pnl", label: t("quoting.pnl"), color: "var(--color-positive)" },
              { id: "inventory", label: t("quoting.inventory"), color: "var(--color-series-3)", dashed: true },
            ]}
          />
        }
      >
        <LineChart
          height={200}
          includeZero
          summary={t("quoting.pnlChart")}
          xLabels={simulation.pnlSeries.map((point) => formatTime(point.t))}
          formatY={(value) => formatUsd(value)}
          series={[
            { id: "inventory", label: t("quoting.inventory"), color: "var(--color-series-3)", dashed: true, values: simulation.pnlSeries.map((point) => point.inventoryUsd) },
            { id: "pnl", label: t("quoting.pnl"), color: "var(--color-positive)", area: true, values: simulation.pnlSeries.map((point) => point.pnlUsd) },
          ]}
        />
      </Panel>
    </div>
  );
}
