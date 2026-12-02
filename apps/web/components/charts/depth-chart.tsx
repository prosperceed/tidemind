"use client";

import type { DepthLevel } from "@tidemind/schemas";
import { formatUsd } from "@/lib/format";
import { useMeasuredWidth } from "@/lib/use-measure";
import { linePath, linearScale, niceTicks } from "./scale";

type DepthChartProps = {
  bids: DepthLevel[];
  asks: DepthLevel[];
  summary: string;
  bidLabel: string;
  askLabel: string;
  height?: number;
};

const PAD = { top: 12, right: 12, bottom: 24, left: 52 };

/** Cumulative depth either side of mid, drawn as stepped areas. Bids left, asks right. */
export function DepthChart({ bids, asks, summary, bidLabel, askLabel, height = 220 }: DepthChartProps) {
  const [ref, width] = useMeasuredWidth();
  const maxOffset = Math.max(...asks.map((level) => level.offsetBps), ...bids.map((level) => Math.abs(level.offsetBps)), 1);
  const maxDepth = Math.max(...asks.map((level) => level.cumulativeUsd), ...bids.map((level) => level.cumulativeUsd), 1);
  const x = linearScale([-maxOffset, maxOffset], [PAD.left, width - PAD.right]);
  const y = linearScale([0, maxDepth * 1.08], [height - PAD.bottom, PAD.top]);
  const ticks = niceTicks(0, maxDepth, 3);

  const stepped = (levels: DepthLevel[], sign: 1 | -1): Array<[number, number]> => {
    const points: Array<[number, number]> = [[x(0), y(0)]];
    let previous = 0;
    for (const level of [...levels].sort((a, b) => Math.abs(a.offsetBps) - Math.abs(b.offsetBps))) {
      const px = x(sign * Math.abs(level.offsetBps));
      points.push([px, y(previous)], [px, y(level.cumulativeUsd)]);
      previous = level.cumulativeUsd;
    }
    points.push([x(sign * maxOffset), y(previous)]);
    return points;
  };

  const area = (points: Array<[number, number]>) => `${linePath(points)}L${points.at(-1)?.[0] ?? 0},${y(0)}Z`;
  const bidPoints = stepped(bids, -1);
  const askPoints = stepped(asks, 1);

  return (
    <div ref={ref} className="w-full min-w-0 overflow-hidden">
      <svg width={width} height={height} role="img" aria-label={summary} className="block">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" />
            <text x={PAD.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="num fill-fg-faint text-[10px]">
              {formatUsd(tick)}
            </text>
          </g>
        ))}
        {[-maxOffset, -maxOffset / 2, 0, maxOffset / 2, maxOffset].map((offset) => (
          <text key={offset} x={x(offset)} y={height - 6} textAnchor="middle" className="num fill-fg-faint text-[10px]">
            {offset === 0 ? "mid" : `${offset > 0 ? "+" : ""}${(offset / 100).toFixed(1)}%`}
          </text>
        ))}
        <path d={area(bidPoints)} fill="var(--color-series-4)" fillOpacity={0.16} />
        <path d={linePath(bidPoints)} fill="none" stroke="var(--color-series-4)" strokeWidth={1.5} />
        <path d={area(askPoints)} fill="var(--color-accent)" fillOpacity={0.16} />
        <path d={linePath(askPoints)} fill="none" stroke="var(--color-accent-strong)" strokeWidth={1.5} />
        <line x1={x(0)} x2={x(0)} y1={PAD.top} y2={height - PAD.bottom} stroke="var(--color-line-strong)" strokeDasharray="2 3" />
        <text x={x(-maxOffset) + 4} y={PAD.top + 10} className="fill-fg-muted text-[10px]">
          {bidLabel}
        </text>
        <text x={x(maxOffset) - 4} y={PAD.top + 10} textAnchor="end" className="fill-fg-muted text-[10px]">
          {askLabel}
        </text>
      </svg>
    </div>
  );
}
