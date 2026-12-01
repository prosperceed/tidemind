"use client";

import { useId, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

type Option<V extends string> = { value: V; label: string };

type SegmentedProps<V extends string> = {
  label: string;
  value: V;
  options: readonly Option<V>[];
  onChange: (value: V) => void;
  hideLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
};

/** Radio group styled as a segmented control. Arrow keys move the selection. */
export function Segmented<V extends string>({ label, value, options, onChange, hideLabel, size = "md", className }: SegmentedProps<V>) {
  const id = useId();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = options.findIndex((option) => option.value === value);
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    if (next) {
      onChange(next.value);
      const target = event.currentTarget.querySelector<HTMLButtonElement>(`[data-value="${next.value}"]`);
      target?.focus();
    }
  };

  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <span id={id} className={cn("block text-xs font-medium text-fg-muted", hideLabel && "sr-only")}>
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={id}
        onKeyDown={onKeyDown}
        className="inline-flex max-w-full rounded-md border border-line-strong bg-ink-850 p-0.5"
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              data-value={option.value}
              onClick={() => onChange(option.value)}
              className={cn(
                "rounded-[5px] px-2.5 font-medium whitespace-nowrap transition-colors",
                size === "sm" ? "h-6 text-2xs" : "h-7 text-xs",
                selected ? "bg-white/[0.08] text-fg shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]" : "text-fg-faint hover:text-fg-muted",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
