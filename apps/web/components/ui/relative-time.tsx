"use client";

import { formatDuration } from "@/lib/format";
import { t } from "@/lib/i18n";
import { useNow } from "@/lib/use-now";

/** "5m ago", kept current with a 30 second tick. */
export function RelativeTime({ iso, className }: { iso: string; className?: string }) {
  const now = useNow(30_000);
  const elapsed = now - Date.parse(iso);
  return (
    <time dateTime={iso} className={className}>
      {elapsed < 60_000 ? t("common.justNow") : t("common.ago", { value: formatDuration(elapsed) })}
    </time>
  );
}
