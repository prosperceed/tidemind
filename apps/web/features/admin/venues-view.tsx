"use client";

import { useEffect, useId, useState } from "react";
import { AlertTriangle, Pencil } from "lucide-react";
import type { AdminVenue, VenueStatus } from "@tidemind/schemas";
import { PageHeader } from "@/components/layout/page-header";
import { ApiErrorState } from "@/components/states/api-error";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { SkeletonRows } from "@/components/ui/skeleton";
import { useApiQuery, useClient } from "@/lib/api/use-api";
import { t } from "@/lib/i18n";
import { useAdminSession } from "./session-provider";
import { InlineError, formatDateTime, hasRole } from "./shared";

const STATUS_TONE: Record<VenueStatus, Tone> = { active: "positive", degraded: "warning", offline: "negative" };

function StatusBadge({ status }: { status: VenueStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{t(`venues.status.${status}`)}</Badge>;
}

type Choice = VenueStatus | "none";

function OverrideDialog({ venue, onClose, onSaved }: { venue: AdminVenue; onClose: () => void; onSaved: (items: AdminVenue[]) => void }) {
  const id = useId();
  const { client } = useClient();
  const { handleError } = useAdminSession();
  const [choice, setChoice] = useState<Choice>(venue.override?.status ?? "none");
  const [reason, setReason] = useState(venue.override?.reason ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const { data } = await client.call("adminVenueOverride", {
        body: { venueId: venue.id, status: choice === "none" ? null : choice, reason },
      });
      onSaved(data.items);
    } catch (caught) {
      handleError(caught);
      setError(caught);
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("admin.venues.editTitle", { venue: venue.name })}
      tone={choice === "offline" ? "danger" : "default"}
      footer={
        <>
          <Button size="sm" variant="ghost" onClick={onClose}>
            {t("admin.cancel")}
          </Button>
          <Button size="sm" variant={choice === "offline" ? "danger" : "primary"} loading={saving} onClick={save}>
            {saving ? t("admin.saving") : t("admin.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field id={`${id}-status`} label={t("admin.venues.statusLabel")}>
          <Select id={`${id}-status`} value={choice} onChange={(event) => setChoice(event.target.value as Choice)}>
            <option value="none">{t("admin.venues.statusNone")}</option>
            <option value="active">{t("admin.venues.statusActive")}</option>
            <option value="degraded">{t("admin.venues.statusDegraded")}</option>
            <option value="offline">{t("admin.venues.statusOffline")}</option>
          </Select>
        </Field>
        {choice !== "none" ? (
          <Field id={`${id}-reason`} label={t("admin.venues.reason")}>
            <textarea
              id={`${id}-reason`}
              value={reason}
              maxLength={280}
              rows={3}
              placeholder={t("admin.venues.reasonPlaceholder")}
              onChange={(event) => setReason(event.target.value)}
              className="w-full rounded-md border border-line-strong bg-ink-850 px-3 py-2 text-sm text-fg placeholder:text-fg-faint focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none"
            />
          </Field>
        ) : null}
        {choice === "offline" ? (
          <p className="flex gap-2 rounded-md border border-negative/30 bg-negative-soft px-3 py-2 text-xs text-negative">
            <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            {t("admin.venues.offlineWarning", { venue: venue.name })}
          </p>
        ) : null}
        <InlineError error={error} />
      </div>
    </Dialog>
  );
}

export function AdminVenuesView() {
  const venues = useApiQuery("adminVenues");
  const { me, handleError } = useAdminSession();
  const [items, setItems] = useState<AdminVenue[] | null>(null);
  const [editing, setEditing] = useState<AdminVenue | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canEdit = hasRole(me.user.role, "operator");

  useEffect(() => {
    if (venues.error) handleError(venues.error);
  }, [handleError, venues.error]);

  const rows = items ?? venues.data?.items ?? null;

  return (
    <>
      <PageHeader title={t("admin.venues.title")} description={t("admin.venues.description")} />
      {notice ? (
        <p role="status" className="mb-4 rounded-md border border-positive/25 bg-positive-soft px-3 py-2 text-xs text-positive">
          {notice}
        </p>
      ) : null}
      {!canEdit ? <p className="mb-4 text-xs text-fg-faint">{t("admin.readOnly")}</p> : null}
      <Panel bodyClassName="p-0">
        {!rows ? (
          venues.status === "error" ? <ApiErrorState error={venues.error} onRetry={venues.refetch} /> : <SkeletonRows rows={6} className="p-4" />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <caption className="sr-only">{t("admin.venues.title")}</caption>
              <thead>
                <tr className="border-b border-line text-2xs text-fg-faint">
                  <th scope="col" className="px-4 py-2.5 font-medium">{t("admin.venues.venue")}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t("admin.venues.adapterStatus")}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t("admin.venues.effectiveStatus")}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t("admin.venues.override")}</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    <span className="sr-only">{t("admin.users.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((venue) => (
                  <tr key={venue.id} className="border-b border-line align-top last:border-0">
                    <th scope="row" className="px-4 py-3 font-normal">
                      <p className="font-medium text-fg">{venue.name}</p>
                      <p className="num text-2xs text-fg-faint">
                        {venue.adapterId} · {t(`venues.kinds.${venue.kind}`)} · {t("venues.pools", { count: venue.poolCount })}
                      </p>
                    </th>
                    <td className="px-4 py-3">
                      <StatusBadge status={venue.adapterStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={venue.effectiveStatus} />
                    </td>
                    <td className="max-w-xs px-4 py-3 text-xs">
                      {venue.override ? (
                        <>
                          <p className="text-fg-muted">{venue.override.reason}</p>
                          <p className="mt-0.5 text-2xs text-fg-faint">
                            {t("admin.venues.by", { who: venue.override.updatedBy, when: formatDateTime(venue.override.updatedAt) })}
                          </p>
                        </>
                      ) : (
                        <span className="text-fg-faint">{t("admin.venues.noOverride")}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canEdit ? (
                        <Button
                          size="sm"
                          aria-label={t("admin.venues.editFor", { venue: venue.name })}
                          onClick={() => setEditing(venue)}
                          icon={<Pencil aria-hidden className="size-3" />}
                        >
                          {t("admin.venues.edit")}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {editing ? (
        <OverrideDialog
          venue={editing}
          onClose={() => setEditing(null)}
          onSaved={(next) => {
            setItems(next);
            setEditing(null);
            setNotice(t("admin.venues.saved"));
          }}
        />
      ) : null}
    </>
  );
}
