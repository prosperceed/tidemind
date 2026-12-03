"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Compass, Route as RouteIcon } from "lucide-react";
import type { RouteQuote, RouteQuoteRequestInput } from "@tidemind/schemas";
import { TidemindApiError } from "@tidemind/sdk";
import { ExplanationPanel, type ExplanationState } from "@/components/ai/explanation-panel";
import { ApiErrorState } from "@/components/states/api-error";
import { DataSourceBadge } from "@/components/states/data-source-badge";
import { StatusMessage } from "@/components/states/status-message";
import { Panel } from "@/components/ui/panel";
import { SkeletonRows } from "@/components/ui/skeleton";
import { useApiAction, useApiQuery, useClient } from "@/lib/api/use-api";
import { formatTime } from "@/lib/format";
import { t } from "@/lib/i18n";
import { usePreferences } from "@/lib/preferences";
import { useNow } from "@/lib/use-now";
import { RouteDetail } from "./route-detail";
import { RouteForm, validateRouteForm, type RouteFormValues } from "./route-form";
import { RouteList } from "./route-list";
import { SwapPanel } from "./swap-panel";

const INITIAL: Omit<RouteFormValues, "venues" | "slippageBps"> = { from: "usdc", to: "ngnc", amount: "2500", maxHops: "3" };

export function RouteExplorer() {
  const assets = useApiQuery("assets");
  const venues = useApiQuery("venues");
  const quote = useApiAction("routeQuote");
  const { client } = useClient();
  const { defaultSlippageBps } = usePreferences();

  const [values, setValues] = useState<RouteFormValues | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lastRequest, setLastRequest] = useState<RouteQuoteRequestInput | null>(null);
  const [explanation, setExplanation] = useState<ExplanationState>({ status: "idle" });
  const explainController = useRef<AbortController | null>(null);

  useEffect(() => () => explainController.current?.abort(), []);

  const form: RouteFormValues | null =
    values ?? (venues.data ? { ...INITIAL, slippageBps: defaultSlippageBps, venues: venues.data.items.map((venue) => venue.id) } : null);

  const explain = useCallback(
    async (target: RouteQuote, routeId: string) => {
      explainController.current?.abort();
      const controller = new AbortController();
      explainController.current = controller;
      setExplanation({ status: "loading" });
      try {
        const result = await client.call("explainRoute", { body: { quote: target, selectedRouteId: routeId }, signal: controller.signal });
        if (!controller.signal.aborted) setExplanation({ status: "success", data: result.data });
      } catch (error) {
        if (controller.signal.aborted) return;
        setExplanation({
          status: "error",
          error: error instanceof TidemindApiError ? error : new TidemindApiError({ code: "INTERNAL_ERROR", message: String(error) }),
        });
      }
    },
    [client],
  );

  const submit = async () => {
    if (!form) return;
    setShowErrors(true);
    if (Object.keys(validateRouteForm(form)).length > 0) return;
    const allVenues = venues.data?.items.length === form.venues.length;
    const request: RouteQuoteRequestInput = {
      from: form.from,
      to: form.to,
      amount: form.amount.trim(),
      maxHops: Number(form.maxHops),
      slippageBps: form.slippageBps,
      venues: allVenues ? undefined : form.venues,
    };
    const result = await quote.run(request);
    setLastRequest(result ? request : null);
    const best = result?.bestRouteId ?? null;
    setSelectedId(best);
    if (result && best) void explain(result, best);
    else setExplanation({ status: "idle" });
  };

  const select = (routeId: string) => {
    setSelectedId(routeId);
    if (quote.data) void explain(quote.data, routeId);
  };

  if (!assets.data || !venues.data || !form) {
    const error = assets.status === "error" ? assets.error : venues.status === "error" ? venues.error : null;
    if (error) {
      return <ApiErrorState error={error} onRetry={() => (assets.status === "error" ? assets.refetch() : venues.refetch())} />;
    }
    return (
      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="surface rounded-lg p-4">
          <SkeletonRows rows={7} />
        </div>
        <div className="surface rounded-lg p-4">
          <SkeletonRows rows={5} />
        </div>
      </div>
    );
  }

  const data = quote.data;
  const selected = data?.routes.find((route) => route.id === selectedId) ?? null;

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)] 2xl:grid-cols-[340px_minmax(0,1fr)_380px]">
      <Panel title={t("routes.title")} actions={<DataSourceBadge source={assets.meta?.source} />} className="lg:sticky lg:top-20">
        <RouteForm
          values={form}
          onChange={setValues}
          onSubmit={submit}
          assets={assets.data.items}
          venues={venues.data.items}
          submitting={quote.status === "loading"}
          showErrors={showErrors}
        />
      </Panel>

      <div className="min-w-0 space-y-4" aria-busy={quote.status === "loading"}>
        <Panel
          title={t("routes.ranked")}
          actions={data ? <QuoteClock quotedAt={data.quotedAt} expiresAt={data.expiresAt} /> : null}
        >
          {quote.status === "idle" ? (
            <StatusMessage icon={Compass} title={t("routes.idleTitle")} body={t("routes.idleBody")} />
          ) : quote.status === "loading" && !data ? (
            <SkeletonRows rows={4} />
          ) : quote.status === "error" ? (
            <ApiErrorState error={quote.error} onRetry={submit} />
          ) : data && data.routes.length === 0 ? (
            <StatusMessage icon={RouteIcon} title={t("routes.noRoutesTitle")} body={t("routes.noRoutesBody")} />
          ) : data ? (
            <div className={quote.status === "loading" ? "opacity-60 transition-opacity" : undefined}>
              <RouteList routes={data.routes} selectedId={selectedId} onSelect={select} toAsset={data.request.to} assets={assets.data.items} />
            </div>
          ) : null}
        </Panel>

        {data && selected ? (
          <Panel title={`#${selected.rank} ${t("routes.path")}`}>
            {lastRequest ? <SwapPanel key={selected.id} route={selected} request={lastRequest} assets={assets.data.items} /> : null}
            <RouteDetail route={selected} quote={data} assets={assets.data.items} />
          </Panel>
        ) : null}
      </div>

      <div className="min-w-0 lg:col-start-2 2xl:col-start-auto 2xl:sticky 2xl:top-20">
        <ExplanationPanel
          state={explanation}
          onRetry={() => {
            if (data && selectedId) void explain(data, selectedId);
          }}
        />
      </div>
    </div>
  );
}

function QuoteClock({ quotedAt, expiresAt }: { quotedAt: string; expiresAt: string }) {
  const now = useNow(1_000);
  const expired = now > Date.parse(expiresAt);
  return (
    <span className={expired ? "text-2xs text-warning" : "num text-2xs text-fg-faint"} role={expired ? "status" : undefined}>
      {expired ? t("routes.expired") : t("routes.quotedAt", { time: formatTime(quotedAt) })}
    </span>
  );
}
