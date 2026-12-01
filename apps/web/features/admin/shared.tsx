"use client";

import { AlertTriangle } from "lucide-react";
import { ADMIN_ROLE_RANK, type AdminRole, type AdminUserStatus } from "@tidemind/schemas";
import { TidemindApiError } from "@tidemind/sdk";
import { Badge, type Tone } from "@/components/ui/badge";
import { t } from "@/lib/i18n";

const ROLE_TONE: Record<AdminRole, Tone> = { owner: "accent", operator: "positive", viewer: "neutral" };

export function RoleBadge({ role }: { role: AdminRole }) {
  return <Badge tone={ROLE_TONE[role]}>{t(`admin.roles.${role}`)}</Badge>;
}

export function UserStatusBadge({ status }: { status: AdminUserStatus }) {
  return <Badge tone={status === "active" ? "positive" : "negative"}>{t(`admin.userStatus.${status}`)}</Badge>;
}

export function hasRole(role: AdminRole, minimum: AdminRole): boolean {
  return ADMIN_ROLE_RANK[role] >= ADMIN_ROLE_RANK[minimum];
}

export function errorMessage(error: unknown): string {
  if (error instanceof TidemindApiError) {
    return error.details[0]?.message ?? error.message;
  }
  return t("states.errorBody");
}

/** Inline error for a failed admin action. Announced to screen readers. */
export function InlineError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md border border-negative/30 bg-negative-soft px-3 py-2 text-xs text-negative">
      <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      {errorMessage(error)}
    </p>
  );
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return t("admin.never");
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}
