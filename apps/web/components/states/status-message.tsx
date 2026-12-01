import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

type StatusMessageProps = {
  icon: LucideIcon;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "negative" | "warning";
  compact?: boolean;
  className?: string;
  role?: "status" | "alert";
};

/** Shared layout for empty, error, offline and rate-limited states. */
export function StatusMessage({ icon: Icon, title, body, action, tone = "neutral", compact, className, role = "status" }: StatusMessageProps) {
  const iconTone = { neutral: "text-fg-faint", negative: "text-negative", warning: "text-warning" }[tone];
  return (
    <div
      role={role}
      className={cn("flex flex-col items-center justify-center text-center", compact ? "gap-2 py-6" : "gap-3 py-12", className)}
    >
      <span className={cn("grid place-items-center rounded-md border border-line-strong bg-ink-800", compact ? "size-8" : "size-10")}>
        <Icon aria-hidden className={cn(compact ? "size-4" : "size-5", iconTone)} strokeWidth={1.75} />
      </span>
      <div className="max-w-sm space-y-1">
        <p className="text-sm font-medium text-fg">{title}</p>
        {body ? <p className="text-xs leading-relaxed text-fg-muted">{body}</p> : null}
      </div>
      {action}
    </div>
  );
}
