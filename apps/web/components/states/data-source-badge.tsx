import { FlaskConical, Radio } from "lucide-react";
import type { DataSource } from "@tidemind/schemas";
import { Badge } from "@/components/ui/badge";
import { t } from "@/lib/i18n";

/** Shown wherever data is displayed, so mock data is never mistaken for market data. */
export function DataSourceBadge({ source }: { source: DataSource | null | undefined }) {
  if (!source) return null;
  if (source === "live") {
    return (
      <Badge tone="positive">
        <Radio aria-hidden className="size-3" />
        {t("common.liveData")}
      </Badge>
    );
  }
  return (
    <Badge tone="warning" title={t("common.mockDataHint")}>
      <FlaskConical aria-hidden className="size-3" />
      {t("common.mockData")}
      <span className="sr-only">. {t("common.mockDataHint")}</span>
    </Badge>
  );
}
