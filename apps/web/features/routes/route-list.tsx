"use client";

import { AlertTriangle, GitBranch } from "lucide-react";
import type { Asset, RouteCandidate } from "@tidemind/schemas";
import { Badge } from "@/components/ui/badge";
import { assetCode, venueName } from "@/lib/assets";
import { cn } from "@/lib/cn";
import { formatAmount, formatBps } from "@/lib/format";
import { t } from "@/lib/i18n";

type RouteListProps = {
  routes: RouteCandidate[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  toAsset: string;
  assets: readonly Asset[];
};

export function RouteList({ routes, selectedId, onSelect, toAsset, assets }: RouteListProps) {
  const code = assetCode(toAsset, assets);
  return (
    <ol className="space-y-2" aria-label={t("routes.ranked")}>
      {routes.map((route) => {
        const selected = route.id === selectedId;
        const best = route.rank === 1;
        return (
          <li key={route.id}>
            <button
              type="button"
              onClick={() => onSelect(route.id)}
              aria-pressed={selected}
              className={cn(
                "group w-full rounded-lg border p-3 text-left transition-colors",
                selected ? "border-accent-line bg-accent-soft/60" : "border-line bg-ink-900/40 hover:border-line-strong hover:bg-white/[0.02]",
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "num grid size-6 shrink-0 place-items-center rounded-md text-2xs",
                    best ? "bg-accent text-white" : "bg-ink-700 text-fg-muted",
                  )}
                >
                  {route.rank}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="num text-base font-medium text-fg">{formatAmount(route.amountOut)}</span>
                    <span className="text-xs text-fg-faint">{code}</span>
                    {best ? <Badge tone="accent">{t("routes.best")}</Badge> : (
                      <span className="num text-2xs text-fg-faint">{t("routes.behindBest", { bps: formatBps(route.shortfallBps) })}</span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {route.venues.map((venue) => (
                      <span key={venue} className="rounded-xs border border-line-strong px-1.5 py-0.5 text-2xs text-fg-muted">
                        {venueName(venue)}
                      </span>
                    ))}
                    {route.isSplit ? (
                      <Badge tone="neutral">
                        <GitBranch aria-hidden className="size-3" />
                        {t("routes.split")}
                      </Badge>
                    ) : null}
                    <span className="text-2xs text-fg-faint">{route.hopCount === 1 ? t("routes.hop") : t("routes.hops", { count: route.hopCount })}</span>
                  </div>
                </div>
                <dl className="num hidden shrink-0 text-right text-2xs sm:block">
                  <div className="flex justify-end gap-2">
                    <dt className="text-fg-faint">{t("routes.impact")}</dt>
                    <dd className="text-fg-muted">{formatBps(route.priceImpactBps)}</dd>
                  </div>
                  <div className="mt-0.5 flex justify-end gap-2">
                    <dt className="text-fg-faint">{t("routes.fees")}</dt>
                    <dd className="text-fg-muted">{formatBps(route.feeBps)}</dd>
                  </div>
                </dl>
              </div>
              {route.warnings.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-1.5 pl-9">
                  {route.warnings.map((warning) => (
                    <li key={warning}>
                      <Badge tone="warning">
                        <AlertTriangle aria-hidden className="size-3" />
                        {t(`routes.warnings.${warning}`)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
