import { t } from "@/lib/i18n";
import { extent, linePath, linearScale } from "./scale";

type SparklineProps = {
  values: number[];
  label: string;
  className?: string;
};

/** Tiny trend line. Colored by direction: accent when flat or up, warning when down. */
export function Sparkline({ values, label, className }: SparklineProps) {
  if (values.length < 2) {
    return (
      <span className="text-2xs text-fg-faint" title={label}>
        {t("dashboard.collecting")}
      </span>
    );
  }
  const width = 80;
  const height = 24;
  const [min, max] = extent(values);
  const x = linearScale([0, Math.max(values.length - 1, 1)], [1, width - 1]);
  const y = linearScale([min, max], [height - 2, 2]);
  const points = values.map((value, index) => [x(index), y(value)] as [number, number]);
  const first = values[0] ?? 0;
  const last = values.at(-1) ?? 0;
  const falling = last < first * 0.9;
  const stroke = falling ? "var(--color-warning)" : "var(--color-accent-strong)";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className ?? "h-6 w-20"} role="img" aria-label={label} preserveAspectRatio="none">
      <path d={linePath(points)} fill="none" stroke={stroke} strokeWidth={1.25} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
