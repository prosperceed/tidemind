import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type StatProps = {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "positive" | "negative" | "warning";
  className?: string;
};

export function Stat({ label, value, hint, tone = "default", className }: StatProps) {
  const toneClass = {
    default: "text-fg",
    positive: "text-positive",
    negative: "text-negative",
    warning: "text-warning",
  }[tone];
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-xs text-fg-faint">{label}</dt>
      <dd className={cn("num mt-1 truncate text-xl font-medium", toneClass)}>{value}</dd>
      {hint ? <dd className="mt-0.5 text-2xs text-fg-faint">{hint}</dd> : null}
    </div>
  );
}

export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <dl className={cn("surface grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-line lg:grid-cols-4", className)}>
      {children}
    </dl>
  );
}

export function StatCell({ children }: { children: ReactNode }) {
  return <div className="bg-ink-900 px-4 py-3.5">{children}</div>;
}
