"use client";

import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import type { ResponseMeta } from "@tidemind/schemas";
import { DataSourceBadge } from "@/components/states/data-source-badge";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/format";
import { t } from "@/lib/i18n";

type ViewToolbarProps = {
  meta: ResponseMeta | null;
  loading?: boolean;
  onRefresh?: () => void;
  children?: ReactNode;
};

/** Data provenance row: mock or live badge, last update time and a refresh button. */
export function ViewToolbar({ meta, loading, onRefresh, children }: ViewToolbarProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <DataSourceBadge source={meta?.source} />
      {meta ? <span className="num text-2xs text-fg-faint">{t("common.updated", { time: formatTime(meta.generatedAt) })}</span> : null}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {children}
        {onRefresh ? (
          <Button size="sm" variant="ghost" onClick={onRefresh} disabled={loading} icon={<RefreshCw aria-hidden className={loading ? "size-3.5 animate-spin" : "size-3.5"} />}>
            {t("common.refresh")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
