import { cn } from "@/lib/cn";

export type Segment = { id: string; label: string; value: number; color: string };

type StackedBarProps = {
  segments: Segment[];
  /** Value that fills the whole bar. Defaults to the segment total. */
  max?: number;
  label: string;
  formatValue?: (value: number) => string;
  showLegend?: boolean;
  className?: string;
};

/** A single horizontal bar split into segments. Used for depth by venue and venue share. */
export function StackedBar({ segments, max, label, formatValue, showLegend, className }: StackedBarProps) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const scale = max ?? total;
  const description = segments
    .map((segment) => `${segment.label} ${formatValue ? formatValue(segment.value) : segment.value}`)
    .join(", ");

  return (
    <div className={cn("min-w-0", className)}>
      <div role="img" aria-label={`${label}: ${description}`} className="flex h-1.5 w-full gap-px overflow-hidden rounded-full bg-white/[0.04]">
        {segments.map((segment) => (
          <span
            key={segment.id}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ width: `${scale > 0 ? (segment.value / scale) * 100 : 0}%`, background: segment.color }}
          />
        ))}
      </div>
      {showLegend ? (
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-2xs sm:grid-cols-3">
          {segments.map((segment) => (
            <li key={segment.id} className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: segment.color }} />
              <span className="truncate text-fg-muted">{segment.label}</span>
              <span className="num ml-auto text-fg">{formatValue ? formatValue(segment.value) : segment.value}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type MeterProps = {
  value: number;
  max: number;
  label: string;
  tone?: "accent" | "warning" | "negative";
};

export function Meter({ value, max, label, tone = "accent" }: MeterProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const color = { accent: "bg-accent", warning: "bg-warning", negative: "bg-negative" }[tone];
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.05]"
    >
      <div className={cn("h-full rounded-full transition-[width] duration-300", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}
