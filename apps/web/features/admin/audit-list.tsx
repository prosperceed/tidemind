import type { AuditAction, AuditEntry } from "@tidemind/schemas";
import { Badge, type Tone } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { t, type MessageKey } from "@/lib/i18n";
import { formatDateTime } from "./shared";

const ACTION_TONE: Partial<Record<AuditAction, Tone>> = {
  "auth.login_failed": "negative",
  "user.disabled": "negative",
  "venue.override_set": "warning",
  "ai.settings_updated": "warning",
  "user.password_reset": "warning",
  "user.created": "accent",
  "user.role_changed": "accent",
};

/** Locale keys cannot contain dots, so each action maps to an underscore key. */
const ACTION_LABEL: Record<AuditAction, MessageKey> = {
  "auth.login": "admin.audit.actions.auth_login",
  "auth.login_failed": "admin.audit.actions.auth_login_failed",
  "auth.logout": "admin.audit.actions.auth_logout",
  "account.password_changed": "admin.audit.actions.account_password_changed",
  "venue.override_set": "admin.audit.actions.venue_override_set",
  "venue.override_cleared": "admin.audit.actions.venue_override_cleared",
  "ai.settings_updated": "admin.audit.actions.ai_settings_updated",
  "ai.cache_cleared": "admin.audit.actions.ai_cache_cleared",
  "user.created": "admin.audit.actions.user_created",
  "user.role_changed": "admin.audit.actions.user_role_changed",
  "user.disabled": "admin.audit.actions.user_disabled",
  "user.enabled": "admin.audit.actions.user_enabled",
  "user.password_reset": "admin.audit.actions.user_password_reset",
};

export function auditActionLabel(action: AuditAction): string {
  return t(ACTION_LABEL[action]);
}

function details(entry: AuditEntry): string {
  return Object.entries(entry.metadata)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(" · ");
}

/** Audit entries as a table. `compact` keeps only time, action and actor for the overview panel. */
export function AuditList({ entries, compact = false }: { entries: AuditEntry[]; compact?: boolean }) {
  return (
    <div className="relative overflow-x-auto">
      <table className={cn("w-full text-left text-xs", !compact && "min-w-[760px]")}>
        <caption className="sr-only">{t("admin.audit.title")}</caption>
        <thead>
          <tr className="border-b border-line text-2xs text-fg-faint">
            <th scope="col" className="px-4 py-2 font-medium">{t("admin.audit.time")}</th>
            <th scope="col" className="px-4 py-2 font-medium">{t("admin.audit.action")}</th>
            <th scope="col" className="px-4 py-2 font-medium">{t("admin.audit.actor")}</th>
            {compact ? null : <th scope="col" className="px-4 py-2 font-medium">{t("admin.audit.target")}</th>}
            {compact ? null : <th scope="col" className="px-4 py-2 font-medium">{t("admin.audit.details")}</th>}
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className="border-b border-line align-top last:border-0">
              <td className="num px-4 py-2.5 whitespace-nowrap text-fg-faint">
                <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
              </td>
              <td className="px-4 py-2.5 whitespace-nowrap">
                <Badge tone={ACTION_TONE[entry.action] ?? "neutral"}>{auditActionLabel(entry.action)}</Badge>
              </td>
              <td className="px-4 py-2.5 text-fg-muted">{entry.actorEmail ?? t("admin.audit.system")}</td>
              {compact ? null : (
                <td className="num px-4 py-2.5 text-fg-faint">{entry.targetType ? `${entry.targetType}:${entry.targetId ?? ""}` : ""}</td>
              )}
              {compact ? null : <td className="max-w-[28rem] px-4 py-2.5 break-words text-fg-faint">{details(entry)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
