import { defineHandler } from "@/server/http/handler";
import { toAuditEntry } from "@/server/admin/audit";
import { requireAdmin } from "@/server/admin/session";

export const GET = defineHandler("adminAudit", async ({ request, query }) => {
  const context = await requireAdmin(request, "viewer");
  const records = await context.store.listAudit({ action: query.action, before: query.before, limit: query.limit + 1 });
  const page = records.slice(0, query.limit);
  const last = page.at(-1);
  return {
    source: "live",
    data: { items: page.map(toAuditEntry), nextBefore: records.length > query.limit && last ? last.id : null },
  };
});
