"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { ScrollText } from "lucide-react";
import { AuditActionSchema, type AuditAction, type AuditEntry } from "@tidemind/schemas";
import { PageHeader } from "@/components/layout/page-header";
import { ApiErrorState } from "@/components/states/api-error";
import { StatusMessage } from "@/components/states/status-message";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { SkeletonRows } from "@/components/ui/skeleton";
import { useClient } from "@/lib/api/use-api";
import { t } from "@/lib/i18n";
import { TidemindApiError } from "@tidemind/sdk";
import { AuditList, auditActionLabel } from "./audit-list";
import { useAdminSession } from "./session-provider";

type Page = { status: "loading" | "ready" | "more"; items: AuditEntry[]; nextBefore: number | null; error: TidemindApiError | null };

export function AuditView() {
  const id = useId();
  const { client } = useClient();
  const { handleError } = useAdminSession();
  const [action, setAction] = useState<AuditAction | "">("");
  const [page, setPage] = useState<Page>({ status: "loading", items: [], nextBefore: null, error: null });

  const load = useCallback(
    async (before: number | null, append: boolean) => {
      setPage((previous) => ({ ...previous, status: append ? "more" : "loading", error: null }));
      try {
        const { data } = await client.call("adminAudit", { query: { action: action || undefined, before: before ?? undefined, limit: 50 } });
        setPage((previous) => ({ status: "ready", items: append ? [...previous.items, ...data.items] : data.items, nextBefore: data.nextBefore, error: null }));
      } catch (error) {
        handleError(error);
        setPage((previous) => ({ ...previous, status: "ready", error: error instanceof TidemindApiError ? error : null }));
      }
    },
    [action, client, handleError],
  );

  useEffect(() => {
    void load(null, false);
  }, [load]);

  return (
    <>
      <PageHeader
        title={t("admin.audit.title")}
        description={t("admin.audit.description")}
        actions={
          <Field id={`${id}-action`} label={t("admin.audit.filter")} className="w-56">
            <Select id={`${id}-action`} value={action} onChange={(event) => setAction(event.target.value as AuditAction | "")}>
              <option value="">{t("admin.audit.allActions")}</option>
              {AuditActionSchema.options.map((value) => (
                <option key={value} value={value}>
                  {auditActionLabel(value)}
                </option>
              ))}
            </Select>
          </Field>
        }
      />
      <Panel bodyClassName="p-0">
        {page.status === "loading" ? (
          <SkeletonRows rows={8} className="p-4" />
        ) : page.error && page.items.length === 0 ? (
          <ApiErrorState error={page.error} onRetry={() => void load(null, false)} />
        ) : page.items.length === 0 ? (
          <StatusMessage icon={ScrollText} title={t("admin.audit.empty")} />
        ) : (
          <>
            <AuditList entries={page.items} />
            {page.nextBefore !== null ? (
              <div className="flex justify-center border-t border-line p-3">
                <Button size="sm" loading={page.status === "more"} onClick={() => void load(page.nextBefore, true)}>
                  {t("admin.audit.loadMore")}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </Panel>
    </>
  );
}
