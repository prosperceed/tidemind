import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type Tone = "neutral" | "accent" | "positive" | "warning" | "negative";

const TONES: Record<Tone, string> = {
  neutral: "border-line-strong bg-white/[0.03] text-fg-muted",
  accent: "border-accent-line bg-accent-soft text-accent-strong",
  positive: "border-positive/25 bg-positive-soft text-positive",
  warning: "border-warning/25 bg-warning-soft text-warning",
  negative: "border-negative/25 bg-negative-soft text-negative",
};

export function Badge({ tone = "neutral", className, ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-xs border px-1.5 text-2xs font-medium tracking-wide whitespace-nowrap",
        TONES[tone],
        className,
      )}
      {...rest}
    />
  );
}

export function Dot({ tone = "neutral", className }: { tone?: Tone; className?: string }) {
  const color = {
    neutral: "bg-fg-faint",
    accent: "bg-accent",
    positive: "bg-positive",
    warning: "bg-warning",
    negative: "bg-negative",
  }[tone];
  return <span aria-hidden className={cn("inline-block size-1.5 rounded-full", color, className)} />;
}
