import type { Severity } from "@tidemind/schemas";
import { Badge, type Tone } from "@/components/ui/badge";
import { t } from "@/lib/i18n";

export const SEVERITY_TONE: Record<Severity, Tone> = { high: "negative", medium: "warning", low: "neutral" };

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <Badge tone={SEVERITY_TONE[severity]}>{t(`insights.severities.${severity}`)}</Badge>;
}
