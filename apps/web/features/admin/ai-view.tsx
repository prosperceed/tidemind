"use client";

import { useEffect, useId, useState } from "react";
import { Trash2 } from "lucide-react";
import type { AdminAiState } from "@tidemind/schemas";
import { PageHeader } from "@/components/layout/page-header";
import { ApiErrorState } from "@/components/states/api-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Stat } from "@/components/ui/stat";
import { Switch } from "@/components/ui/switch";
import { useApiQuery, useClient } from "@/lib/api/use-api";
import { formatPct } from "@/lib/format";
import { t } from "@/lib/i18n";
import { useAdminSession } from "./session-provider";
import { InlineError, formatDateTime, hasRole } from "./shared";

function SettingsPanel({ state, canEdit, onSaved }: { state: AdminAiState; canEdit: boolean; onSaved: (next: AdminAiState) => void }) {
  const id = useId();
  const { client } = useClient();
  const { handleError } = useAdminSession();
  const [enabled, setEnabled] = useState(state.settings.modelCallsEnabled);
  const [limit, setLimit] = useState(String(state.settings.rateLimitPerMinute));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const limitNumber = Number(limit);
  const limitValid = Number.isInteger(limitNumber) && limitNumber >= 1 && limitNumber <= 600;
  const dirty = enabled !== state.settings.modelCallsEnabled || limitNumber !== state.settings.rateLimitPerMinute;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const { data } = await client.call("adminAiSettings", { body: { modelCallsEnabled: enabled, rateLimitPerMinute: limitNumber } });
      onSaved(data);
    } catch (caught) {
      handleError(caught);
      setError(caught);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title={t("admin.ai.settings")} description={t("admin.ai.settingsHint")}>
      <div className="space-y-5">
        {canEdit ? (
          <Switch id={`${id}-calls`} label={t("admin.ai.modelCalls")} description={t("admin.ai.modelCallsHint")} checked={enabled} onChange={setEnabled} />
        ) : (
          <div className="flex items-center justify-between text-xs">
            <span className="text-fg-muted">{t("admin.ai.modelCalls")}</span>
            <Badge tone={enabled ? "positive" : "warning"}>{enabled ? t("admin.overview.on") : t("admin.overview.paused")}</Badge>
          </div>
        )}
        <Field id={`${id}-limit`} label={t("admin.ai.rateLimit")} hint={t("admin.ai.rateLimitHint")}>
          <Input
            id={`${id}-limit`}
            inputMode="numeric"
            className="num max-w-40"
            value={limit}
            disabled={!canEdit}
            invalid={!limitValid}
            aria-describedby={`${id}-limit-hint`}
            onChange={(event) => setLimit(event.target.value.replace(/\D/g, ""))}
          />
        </Field>
        <InlineError error={error} />
        {canEdit ? (
          <Button variant="primary" size="sm" loading={saving} disabled={!dirty || !limitValid} onClick={save}>
            {saving ? t("admin.saving") : t("admin.save")}
          </Button>
        ) : (
          <p className="text-2xs text-fg-faint">{t("admin.readOnly")}</p>
        )}
      </div>
    </Panel>
  );
}

function CachePanel({ state, canEdit, onCleared }: { state: AdminAiState; canEdit: boolean; onCleared: (count: number) => void }) {
  const { client } = useClient();
  const { handleError } = useAdminSession();
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const { entries, hits, misses } = state.cache;
  const lookups = hits + misses;

  const clear = async () => {
    setClearing(true);
    setError(null);
    try {
      const { data } = await client.call("adminAiCacheClear", { body: {} });
      setConfirming(false);
      onCleared(data.cleared);
    } catch (caught) {
      handleError(caught);
      setError(caught);
    } finally {
      setClearing(false);
    }
  };

  return (
    <Panel
      title={t("admin.ai.cache")}
      actions={
        canEdit ? (
          <Button size="sm" variant="danger" icon={<Trash2 aria-hidden className="size-3" />} onClick={() => setConfirming(true)} disabled={entries === 0}>
            {t("admin.ai.clearCache")}
          </Button>
        ) : null
      }
    >
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label={t("admin.ai.entries")} value={entries} hint={state.cache.kind} />
        <Stat label={t("admin.ai.hits")} value={hits} />
        <Stat label={t("admin.ai.misses")} value={misses} />
        <Stat label={t("admin.ai.hitRate")} value={lookups ? formatPct((hits / lookups) * 100) : "n/a"} />
      </dl>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        tone="danger"
        title={t("admin.ai.clearCacheTitle")}
        description={t("admin.ai.clearCacheBody")}
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              {t("admin.cancel")}
            </Button>
            <Button size="sm" variant="danger" loading={clearing} onClick={clear}>
              {t("admin.ai.clearCache")}
            </Button>
          </>
        }
      >
        <InlineError error={error} />
      </Dialog>
    </Panel>
  );
}

export function AdminAiView() {
  const ai = useApiQuery("adminAi");
  const { me, handleError } = useAdminSession();
  const [state, setState] = useState<AdminAiState | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canEdit = hasRole(me.user.role, "operator");

  useEffect(() => {
    if (ai.error) handleError(ai.error);
  }, [ai.error, handleError]);

  const data = state ?? ai.data;

  return (
    <>
      <PageHeader title={t("admin.ai.title")} description={t("admin.ai.description")} />
      {notice ? (
        <p role="status" className="mb-4 rounded-md border border-positive/25 bg-positive-soft px-3 py-2 text-xs text-positive">
          {notice}
        </p>
      ) : null}
      {!data ? (
        ai.status === "error" ? <ApiErrorState error={ai.error} onRetry={ai.refetch} /> : <SkeletonRows rows={8} />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <SettingsPanel
              key={`${data.settings.modelCallsEnabled}-${data.settings.rateLimitPerMinute}`}
              state={data}
              canEdit={canEdit}
              onSaved={(next) => {
                setState(next);
                setNotice(t("admin.ai.saved"));
              }}
            />
            <Panel title={t("admin.ai.providers")} description={t("admin.ai.providersHint")} bodyClassName="p-0">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-2xs text-fg-faint">
                    <th scope="col" className="px-4 py-2 font-medium">{t("admin.ai.provider")}</th>
                    <th scope="col" className="px-4 py-2 font-medium">{t("admin.ai.fastModel")}</th>
                    <th scope="col" className="px-4 py-2 font-medium">{t("admin.ai.reasoningModel")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.providers.map((provider) => (
                    <tr key={provider.id} className="border-b border-line last:border-0">
                      <th scope="row" className="px-4 py-2.5 font-normal">
                        <span className="mr-2 text-fg">{provider.id}</span>
                        <Badge tone={provider.configured ? "positive" : "neutral"}>
                          {provider.configured ? t("admin.ai.configured") : t("admin.ai.notConfigured")}
                        </Badge>
                      </th>
                      <td className="num px-4 py-2.5 text-fg-muted">{provider.models.fast ?? "n/a"}</td>
                      <td className="num px-4 py-2.5 text-fg-muted">{provider.models.reasoning ?? "n/a"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="border-t border-line px-4 py-2.5 text-2xs text-fg-faint">{t("admin.ai.activeChain", { chain: data.activeChain.join(" → ") })}</p>
            </Panel>
          </div>

          <CachePanel
            state={data}
            canEdit={canEdit}
            onCleared={(count) => {
              setState({ ...data, cache: { ...data.cache, entries: 0 } });
              setNotice(t("admin.ai.cleared", { count }));
            }}
          />

          <Panel title={t("admin.ai.recent")} bodyClassName="p-0">
            {data.recentRequests.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-fg-faint">{t("admin.ai.recentEmpty")}</p>
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-2xs text-fg-faint">
                      <th scope="col" className="px-4 py-2 font-medium">{t("admin.ai.time")}</th>
                      <th scope="col" className="px-4 py-2 font-medium">{t("admin.ai.origin")}</th>
                      <th scope="col" className="px-4 py-2 font-medium">{t("admin.ai.provider")}</th>
                      <th scope="col" className="px-4 py-2 font-medium">{t("admin.ai.model")}</th>
                      <th scope="col" className="px-4 py-2 font-medium">{t("admin.ai.fallback")}</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">{t("admin.ai.latency")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentRequests.map((request) => (
                      <tr key={request.id} className="border-b border-line last:border-0">
                        <td className="num px-4 py-2 text-fg-faint">{formatDateTime(request.createdAt)}</td>
                        <td className="px-4 py-2">
                          <Badge tone={request.origin === "fallback" ? "warning" : request.origin === "cache" ? "neutral" : "positive"}>
                            {t(`admin.ai.origins.${request.origin}`)}
                          </Badge>
                        </td>
                        <td className="px-4 py-2 text-fg-muted">{request.provider}</td>
                        <td className="num px-4 py-2 text-fg-muted">{request.model ?? "n/a"}</td>
                        <td className="px-4 py-2 text-fg-faint">{request.fallbackReason ?? ""}</td>
                        <td className="num px-4 py-2 text-right text-fg-muted">{request.latencyMs} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
