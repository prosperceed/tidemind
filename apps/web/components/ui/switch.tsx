"use client";

import { cn } from "@/lib/cn";

type SwitchProps = {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  tone?: "accent" | "negative";
};

export function Switch({ id, checked, onChange, label, description, tone = "accent" }: SwitchProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-xs font-medium text-fg-muted">
          {label}
        </label>
        {description ? <p className="mt-0.5 text-2xs text-fg-faint">{description}</p> : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full border transition-colors",
          checked
            ? tone === "negative"
              ? "border-negative/50 bg-negative/70"
              : "border-accent-line bg-accent"
            : "border-line-strong bg-ink-700",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute top-0.5 left-0.5 size-3.5 rounded-full bg-white shadow transition-transform",
            checked && "translate-x-4",
          )}
        />
      </button>
    </div>
  );
}
