"use client";

import { useDeferredValue, useId, useState } from "react";
import { ExternalLink, FilterX, GitPullRequestArrow, Search } from "lucide-react";
import type { PoolSortKey, PoolSummary, SortOrder, Venue, VenueKind, VenueStatus } from "@tidemind/schemas";
import { ApiErrorState } from "@/components/states/api-error";
import { StatusMessage } from "@/components/states/status-message";
import { Badge, Dot, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { SortableHeader } from "@/components/ui/sortable-header";
import { useApiQuery } from "@/lib/api/use-api";
import { pairLabel, venueName } from "@/lib/assets";
import { cn } from "@/lib/cn";
import { formatBps, formatDuration, formatUsd, minutesSince } from "@/lib/format";
import { t } from "@/lib/i18n";
import { StaleError } from "@/features/shared/stale-error";
import { ViewToolbar } from "@/features/shared/view-toolbar";

const STATUS_TONE: Record<VenueStatus, Tone> = { active: "positive", degraded: "warning", offline: "negative" };
const STALE_MINUTES = 30;

type KindFilter = VenueKind | "all";

export function VenuesView() {
  const id = useId();
  const venues = useApiQuery("venues");
  const [venue, setVenue] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<PoolSortKey>("depthUsd2pct");
  const [order, setOrder] = useState<SortOrder>("desc");
  const q = useDeferredValue(search.trim());

  const pools = useApiQuery("pools", {
    venue: venue || undefined,
    kind: kind === "all" ? undefined : kind,
    q: q || undefined,
    sort,
    order,
  });

  const onSort = (column: PoolSortKey) => {
    if (column === sort) setOrder(order === "asc" ? "desc" : "asc");
    else {
      setSort(column);
      setOrder(column === "spreadBps" || column === "feeBps" ? "asc" : "desc");
    }
  };

  const clear = () => {
    setVenue("");
    setKind("all");
    setSearch("");
  };

  return (
    <div>
      <ViewToolbar meta={pools.meta ?? venues.meta} loading={pools.status === "loading"} onRefresh={() => { venues.refetch(); pools.refetch(); }} />

      <section aria-labelledby={`${id}-venues`}>
        <h2 id={`${id}-venues`} className="sr-only">
          {t("venues.venueList")}
        </h2>
        {venues.data ? (
          <VenueGrid venues={venues.data.items} />
        ) : venues.status === "error" ? (
          <ApiErrorState error={venues.error} onRetry={venues.refetch} compact />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-[112px] rounded-lg" />
            ))}
          </div>
        )}
      </section>

      {venues.data && venues.data.planned.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-start gap-3 rounded-lg border border-line-strong bg-ink-850 px-4 py-3">
          <GitPullRequestArrow aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-strong" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-fg">{t("venues.plannedTitle", { venues: venues.data.planned.map((venue) => venue.name).join(", ") })}</p>
            <p className="mt-0.5 text-xs text-fg-muted">{t("venues.plannedBody")}</p>
          </div>
          <a
            href="https://github.com/prosperceed/tidemind/issues?q=is%3Aissue+is%3Aopen+label%3A%22venue+adapter%22"
            className="inline-flex items-center gap-1 self-center rounded-xs text-xs text-accent-strong hover:text-fg"
          >
            {t("venues.plannedCta")}
            <ExternalLink aria-hidden className="size-3" />
          </a>
        </div>
      ) : null}

      <Panel title={t("venues.poolTable")} className="mt-4" bodyClassName="p-0">
        <div className="flex flex-wrap items-end gap-3 border-b border-line px-4 py-3">
          <Field id={`${id}-search`} label={t("venues.search")} className="w-full sm:w-56">
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-faint" />
              <Input id={`${id}-search`} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("venues.searchPlaceholder")} className="pl-8" />
            </div>
          </Field>
          <Field id={`${id}-venue`} label={t("venues.filterVenue")} className="w-full sm:w-48">
            <Select id={`${id}-venue`} value={venue} onChange={(event) => setVenue(event.target.value)}>
              <option value="">{t("common.all")}</option>
              {venues.data?.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Segmented
            label={t("venues.filterKind")}
            value={kind}
            onChange={setKind}
            options={[
              { value: "all", label: t("common.all") },
              { value: "sdex", label: t("venues.kinds.sdex") },
              { value: "classic-pool", label: t("venues.kinds.classic-pool") },
              { value: "soroban-amm", label: t("venues.kinds.soroban-amm") },
            ]}
          />
          {pools.data ? <span className="num ml-auto self-center text-2xs text-fg-faint">{t("venues.pools", { count: pools.data.total })}</span> : null}
        </div>

        {pools.status === "error" && pools.data ? <div className="px-4 pt-4"><StaleError error={pools.error} onRetry={pools.refetch} /></div> : null}

        {!pools.data ? (
          pools.status === "error" ? (
            <ApiErrorState error={pools.error} onRetry={pools.refetch} />
          ) : (
            <SkeletonRows rows={8} className="p-4" />
          )
        ) : pools.data.items.length === 0 ? (
          <StatusMessage
            icon={FilterX}
            title={t("venues.noPoolsTitle")}
            body={t("venues.noPoolsBody")}
            action={
              <Button size="sm" onClick={clear}>
                {t("venues.clearFilters")}
              </Button>
            }
          />
        ) : (
          <PoolTable pools={pools.data.items} sort={sort} order={order} onSort={onSort} loading={pools.status === "loading"} />
        )}
      </Panel>
    </div>
  );
}

function VenueGrid({ venues }: { venues: Venue[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {venues.map((venue) => (
        <li key={venue.id} className="surface rounded-lg p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-medium text-fg">
                <Dot tone={STATUS_TONE[venue.status]} />
                {venue.name}
              </p>
              <p className="mt-0.5 text-2xs text-fg-faint">
                {t(`venues.kinds.${venue.kind}`)} · {venue.models.map((model) => t(`venues.models.${model}`)).join(", ")}
              </p>
            </div>
            <Badge tone={STATUS_TONE[venue.status]}>{t(`venues.status.${venue.status}`)}</Badge>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-2xs">
            <div>
              <dt className="text-fg-faint">{t("venues.tvl")}</dt>
              <dd className="num mt-0.5 text-sm text-fg">{formatUsd(venue.tvlUsd)}</dd>
            </div>
            <div>
              <dt className="text-fg-faint">{t("venues.volume")}</dt>
              <dd className="num mt-0.5 text-sm text-fg">{formatUsd(venue.volume24hUsd)}</dd>
            </div>
            <div>
              <dt className="text-fg-faint">{t("venues.adapter")}</dt>
              <dd className="num mt-0.5 truncate text-fg-muted" title={venue.adapter.id}>
                {venue.adapter.mode} · {t("venues.pools", { count: venue.poolCount })}
              </dd>
            </div>
          </dl>
          <a href={venue.docsUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 rounded-xs text-2xs text-fg-faint hover:text-fg">
            {t("venues.docs")}
            <ExternalLink aria-hidden className="size-3" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

type PoolTableProps = {
  pools: PoolSummary[];
  sort: PoolSortKey;
  order: SortOrder;
  onSort: (column: PoolSortKey) => void;
  loading: boolean;
};

function PoolTable({ pools, sort, order, onSort, loading }: PoolTableProps) {
  const header = { sort, order, onSort };
  return (
    <div className={cn("relative overflow-x-auto", loading && "opacity-60 transition-opacity")}>
      <table className="w-full min-w-[860px] text-left text-sm">
        <caption className="sr-only">{t("venues.poolTable")}</caption>
        <thead>
          <tr className="border-b border-line text-2xs text-fg-faint">
            <th scope="col" className="px-4 py-2.5 font-medium">{t("venues.pair")}</th>
            <th scope="col" className="px-4 py-2.5 font-medium">{t("venues.venue")}</th>
            <th scope="col" className="px-4 py-2.5 font-medium">{t("venues.model")}</th>
            <SortableHeader column="feeBps" label={t("venues.fee")} {...header} />
            <SortableHeader column="tvlUsd" label={t("venues.tvl")} {...header} />
            <SortableHeader column="depthUsd2pct" label={t("venues.depth")} {...header} />
            <SortableHeader column="spreadBps" label={t("venues.spread")} {...header} />
            <SortableHeader column="volume24hUsd" label={t("venues.volume")} {...header} />
            <th scope="col" className="px-4 py-2.5 text-right font-medium">{t("venues.updated")}</th>
          </tr>
        </thead>
        <tbody>
          {pools.map((pool) => {
            const age = minutesSince(pool.updatedAt);
            return (
              <tr key={pool.id} className="border-b border-line last:border-0 hover:bg-white/[0.02]">
                <th scope="row" className="px-4 py-2.5 font-medium text-fg">{pairLabel(pool.pairId)}</th>
                <td className="px-4 py-2.5 text-fg-muted">{venueName(pool.venueId)}</td>
                <td className="px-4 py-2.5 text-xs text-fg-faint">{t(`venues.models.${pool.model}`)}</td>
                <td className="num px-4 py-2.5 text-right text-xs text-fg-muted">{formatBps(pool.feeBps, 0)}</td>
                <td className="num px-4 py-2.5 text-right text-xs text-fg">{formatUsd(pool.tvlUsd)}</td>
                <td className="num px-4 py-2.5 text-right text-xs text-fg">{formatUsd(pool.depthUsd2pct)}</td>
                <td className="num px-4 py-2.5 text-right text-xs text-fg-muted">{formatBps(pool.spreadBps)}</td>
                <td className="num px-4 py-2.5 text-right text-xs text-fg-muted" title={pool.volume24hUsd === null ? t("venues.volumePairOnly") : undefined}>
                  {formatUsd(pool.volume24hUsd)}
                </td>
                <td className="px-4 py-2.5 text-right">
                  {age >= STALE_MINUTES ? (
                    <Badge tone="warning">{t("venues.stale")} {formatDuration(age * 60_000)}</Badge>
                  ) : (
                    <span className="num text-2xs text-fg-faint">{age === 0 ? t("common.justNow") : t("common.ago", { value: formatDuration(age * 60_000) })}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
