"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { useMeasuredWidth } from "@/lib/use-measure";
import { extent, linePath, linearScale, niceTicks } from "./scale";

export type Series = {
  id: string;
  label: string;
  color: string;
  values: number[];
  area?: boolean;
  dashed?: boolean;
};

type LineChartProps = {
  series: Series[];
  /** One label per point, shown on the x axis and in the readout. */
  xLabels: string[];
  formatY: (value: number) => string;
  /** Short description for screen readers, for example "Slippage over 14 days". */
  summary: string;
  height?: number;
  includeZero?: boolean;
};

const PAD = { top: 12, right: 12, bottom: 24, left: 56 };

/**
 * Multi-series line chart. Hover or focus it and use the arrow keys to read
 * exact values; the readout is announced through a live region.
 */
export function LineChart({ series, xLabels, formatY, summary, height = 220, includeZero = false }: LineChartProps) {
  const [ref, width] = useMeasuredWidth();
  const [active, setActive] = useState<number | null>(null);
  const readoutId = useId();
  const count = Math.max(...series.map((entry) => entry.values.length), 0);

  const [min, max] = extent(series.flatMap((entry) => entry.values), includeZero);
  const x = linearScale([0, Math.max(count - 1, 1)], [PAD.left, width - PAD.right]);
  const y = linearScale([min, max], [height - PAD.bottom, PAD.top]);
  const yTicks = niceTicks(min, max, 4).filter((tick) => tick >= min && tick <= max);
  const xTickEvery = Math.max(1, Math.ceil(count / Math.max(2, Math.floor(width / 110))));

  const pointFromEvent = (clientX: number, rect: DOMRect) => {
    const ratio = (clientX - rect.left - PAD.left) / Math.max(rect.width - PAD.left - PAD.right, 1);
    return Math.min(count - 1, Math.max(0, Math.round(ratio * (count - 1))));
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (count === 0) return;
    const current = active ?? count - 1;
    const next = event.key === "ArrowRight" ? current + 1 : event.key === "ArrowLeft" ? current - 1 : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : null;
    if (next === null) return;
    event.preventDefault();
    setActive(Math.min(count - 1, Math.max(0, next)));
  };

  const readout =
    active === null
      ? null
      : `${xLabels[active] ?? ""}: ${series.map((entry) => `${entry.label} ${formatY(entry.values[active] ?? Number.NaN)}`).join(", ")}`;

  return (
    <div ref={ref} className="relative w-full min-w-0 overflow-hidden">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={summary}
        aria-describedby={readoutId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerMove={(event) => setActive(pointFromEvent(event.clientX, event.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        className="block overflow-visible rounded-sm focus-visible:outline-offset-4"
      >
        <defs>
          {series.map((entry) => (
            <linearGradient key={entry.id} id={`${readoutId}-${entry.id}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={entry.color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={entry.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>

        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" />
            <text x={PAD.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="num fill-fg-faint text-[10px]">
              {formatY(tick)}
            </text>
          </g>
        ))}

        {xLabels.map((label, index) =>
          index % xTickEvery === 0 ? (
            <text key={`${label}-${index}`} x={x(index)} y={height - 6} textAnchor="middle" className="num fill-fg-faint text-[10px]">
              {label}
            </text>
          ) : null,
        )}

        {series.map((entry) => {
          const points = entry.values.map((value, index) => [x(index), y(value)] as [number, number]);
          const baseline = y(Math.max(min, Math.min(max, 0)));
          return (
            <g key={entry.id}>
              {entry.area && points.length > 1 ? (
                <path
                  d={`${linePath(points)}L${points.at(-1)?.[0] ?? 0},${baseline}L${points[0]?.[0] ?? 0},${baseline}Z`}
                  fill={`url(#${readoutId}-${entry.id})`}
                />
              ) : null}
              <path
                d={linePath(points)}
                fill="none"
                stroke={entry.color}
                strokeWidth={1.5}
                strokeDasharray={entry.dashed ? "4 4" : undefined}
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {active !== null ? (
          <g aria-hidden>
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={height - PAD.bottom} stroke="var(--color-line-strong)" />
            {series.map((entry) => {
              const value = entry.values[active];
              if (value === undefined) return null;
              return <circle key={entry.id} cx={x(active)} cy={y(value)} r={3} fill="var(--color-ink-900)" stroke={entry.color} strokeWidth={1.5} />;
            })}
          </g>
        ) : null}
      </svg>

      {active !== null ? (
        <div
          aria-hidden
          className="pointer-events-none absolute top-1 z-10 rounded-md border border-line-strong bg-ink-800/95 px-2.5 py-1.5 text-2xs shadow-lg backdrop-blur"
          style={{ left: Math.min(Math.max(x(active) + 10, PAD.left), width - 170) }}
        >
          <p className="num text-fg-faint">{xLabels[active]}</p>
          {series.map((entry) => (
            <p key={entry.id} className="mt-0.5 flex items-center gap-1.5">
              <span className="size-1.5 rounded-full" style={{ background: entry.color }} />
              <span className="text-fg-muted">{entry.label}</span>
              <span className="num ml-auto pl-3 text-fg">{formatY(entry.values[active] ?? Number.NaN)}</span>
            </p>
          ))}
        </div>
      ) : null}

      <p id={readoutId} className="sr-only" aria-live="polite">
        {readout}
      </p>
    </div>
  );
}

export function ChartLegend({ series }: { series: Pick<Series, "id" | "label" | "color" | "dashed">[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-fg-muted">
      {series.map((entry) => (
        <li key={entry.id} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-0.5 w-3 rounded-full"
            style={{ background: entry.dashed ? `repeating-linear-gradient(90deg, ${entry.color} 0 3px, transparent 3px 5px)` : entry.color }}
          />
          {entry.label}
        </li>
      ))}
    </ul>
  );
}
