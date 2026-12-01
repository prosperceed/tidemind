import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type PanelProps = {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  as?: "section" | "div" | "aside";
  id?: string;
};

export function Panel({ title, description, actions, children, className, bodyClassName, as: Tag = "section", id }: PanelProps) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <Tag id={id} aria-labelledby={title ? headingId : undefined} className={cn("surface rounded-lg", className)}>
      {title || actions ? (
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            {title ? (
              <h2 id={headingId} className="text-[13px] font-medium tracking-tight text-fg">
                {title}
              </h2>
            ) : null}
            {description ? <p className="mt-0.5 text-xs text-fg-faint">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </Tag>
  );
}
