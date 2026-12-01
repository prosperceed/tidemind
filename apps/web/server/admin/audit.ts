import type { AuditEntry } from "@tidemind/schemas";
import type { AdminContext } from "./session";
import type { AuditInput, AuditMetadata, AuditRecord } from "./store";

/** Records an action by the signed-in admin. Never pass passwords or tokens in metadata. */
export function audit(
  context: Pick<AdminContext, "store" | "user">,
  action: AuditInput["action"],
  target: { type: string; id: string } | null,
  metadata: AuditMetadata = {},
): Promise<void> {
  return context.store.recordAudit({
    actorId: context.user.id,
    actorEmail: context.user.email,
    action,
    targetType: target?.type ?? null,
    targetId: target?.id ?? null,
    metadata,
  });
}

export function toAuditEntry(record: AuditRecord): AuditEntry {
  return {
    id: String(record.id),
    action: record.action,
    actorEmail: record.actorEmail,
    targetType: record.targetType,
    targetId: record.targetId,
    metadata: record.metadata,
    createdAt: record.createdAt.toISOString(),
  };
}
