import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

const control =
  "h-9 w-full rounded-md border border-line-strong bg-ink-850 px-3 text-sm text-fg placeholder:text-fg-faint transition-colors hover:border-white/20 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 aria-invalid:border-negative/60 disabled:opacity-60";

type FieldProps = {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
};

/** Label, control, hint and error, wired together for assistive tech. */
export function Field({ id, label, hint, error, children, className }: FieldProps) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <label htmlFor={id} className="block text-xs font-medium text-fg-muted">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-2xs text-negative">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-2xs text-fg-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function describedBy(id: string, error?: string | null, hint?: ReactNode): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { suffix?: ReactNode; invalid?: boolean };

export function Input({ className, suffix, invalid, ...rest }: InputProps) {
  if (!suffix) return <input aria-invalid={invalid || undefined} className={cn(control, className)} {...rest} />;
  return (
    <div className="relative">
      <input aria-invalid={invalid || undefined} className={cn(control, "pr-16", className)} {...rest} />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-fg-faint">{suffix}</span>
    </div>
  );
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={cn(control, "appearance-none pr-8", className)} {...rest}>
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-fg-faint" />
    </div>
  );
}
