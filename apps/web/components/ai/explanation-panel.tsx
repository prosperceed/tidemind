"use client";

import { AlertTriangle, Cpu, FileText, Info, MessageSquareText } from "lucide-react";
import type { ExplainRouteResponse } from "@tidemind/schemas";
import type { TidemindApiError } from "@tidemind/sdk";
import { ApiErrorState } from "@/components/states/api-error";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { t } from "@/lib/i18n";

export type ExplanationState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: ExplainRouteResponse }
  | { status: "error"; error: TidemindApiError };

const CONFIDENCE_TONE = { low: "warning", medium: "neutral", high: "positive" } as const;

/**
 * "Why this route" panel. Every state is explicit: idle, loading, model
 * output, cached output, template fallback and error. Model text is always
 * labelled with its provider and the inputs it was based on.
 */
export function ExplanationPanel({ state, onRetry }: { state: ExplanationState; onRetry: () => void }) {
  return (
    <section aria-labelledby="why-route" aria-live="polite" aria-busy={state.status === "loading"} className="surface rounded-lg">
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 id="why-route" className="flex items-center gap-2 text-[13px] font-medium text-fg">
          <MessageSquareText aria-hidden className="size-3.5 text-fg-muted" />
          {t("ai.whyTitle")}
        </h2>
        {state.status === "success" ? <OriginBadge data={state.data} /> : null}
      </header>
      <div className="p-4">
        {state.status === "idle" ? <p className="text-xs text-fg-faint">{t("ai.selectRoute")}</p> : null}
        {state.status === "loading" ? <Loading /> : null}
        {state.status === "error" ? (
          <div>
            <ApiErrorState error={state.error} onRetry={onRetry} compact />
            <p className="text-center text-2xs text-fg-faint">{t("ai.errorBody")}</p>
          </div>
        ) : null}
        {state.status === "success" ? <Explanation data={state.data} /> : null}
      </div>
    </section>
  );
}

function OriginBadge({ data }: { data: ExplainRouteResponse }) {
  if (data.provenance.origin === "fallback") {
    return (
      <Badge tone="neutral">
        <FileText aria-hidden className="size-3" />
        {t("ai.template")}
      </Badge>
    );
  }
  return (
    <span className="flex items-center gap-1.5">
      {data.provenance.origin === "cache" ? <Badge tone="neutral">{t("ai.fromCache")}</Badge> : null}
      <Badge tone="accent">
        <Cpu aria-hidden className="size-3" />
        {t("ai.generated")}
      </Badge>
    </span>
  );
}

function Loading() {
  return (
    <div>
      <p className="mb-3 flex items-center gap-2 text-xs text-fg-muted">
        <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-accent" />
        {t("ai.loading")}
      </p>
      <div aria-hidden className="space-y-2">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-3/5" />
        <Skeleton className="mt-4 h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

function Explanation({ data }: { data: ExplainRouteResponse }) {
  const { explanation, provenance, inputsUsed } = data;
  const notice =
    provenance.origin === "fallback" && provenance.fallbackReason
      ? t(`ai.fallbackNotice.${provenance.fallbackReason}`)
      : provenance.provider === "mock"
        ? t("ai.mockNotice")
        : null;

  return (
    <div className="space-y-4">
      {notice ? (
        <p className="flex gap-2 rounded-md border border-line-strong bg-ink-800 px-3 py-2 text-2xs leading-relaxed text-fg-muted">
          <Info aria-hidden className="mt-0.5 size-3 shrink-0 text-fg-faint" />
          {notice}
        </p>
      ) : null}

      <p className="text-sm leading-relaxed text-fg">{explanation.summary}</p>

      <ul className="space-y-2">
        {explanation.reasons.map((reason) => (
          <li key={reason.title} className="rounded-md border border-line bg-ink-900/50 px-3 py-2.5">
            <p className="text-xs font-medium text-fg">{reason.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">{reason.detail}</p>
          </li>
        ))}
      </ul>

      {explanation.risks.length > 0 ? (
        <div>
          <h3 className="mb-1.5 text-2xs font-medium tracking-wide text-fg-faint uppercase">{t("ai.risks")}</h3>
          <ul className="space-y-1.5">
            {explanation.risks.map((risk) => (
              <li key={risk} className="flex gap-2 text-xs leading-relaxed text-warning">
                <AlertTriangle aria-hidden className="mt-0.5 size-3 shrink-0" />
                <span className="text-fg-muted">{risk}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex items-center gap-2 text-2xs text-fg-faint">
        {t("ai.confidence")}
        <Badge tone={CONFIDENCE_TONE[explanation.confidence]}>{t(`ai.confidenceLevels.${explanation.confidence}`)}</Badge>
      </div>

      <details className="group rounded-md border border-line">
        <summary className="cursor-pointer list-none px-3 py-2 text-2xs font-medium text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden">
          {t("ai.inputs")}
        </summary>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-line px-3 py-2 text-2xs">
          {inputsUsed.map((input) => (
            <div key={input.label} className="contents">
              <dt className="text-fg-faint">{input.label}</dt>
              <dd className="num text-right text-fg-muted">{input.value}</dd>
            </div>
          ))}
        </dl>
      </details>

      <dl className="grid grid-cols-3 gap-2 border-t border-line pt-3 text-2xs">
        <div>
          <dt className="text-fg-faint">{t("ai.provider")}</dt>
          <dd className="mt-0.5 text-fg-muted">{provenance.provider}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-fg-faint">{t("ai.model")}</dt>
          <dd className="num mt-0.5 truncate text-fg-muted" title={provenance.model ?? undefined}>
            {provenance.model ?? t("common.none")}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-fg-faint">{t("ai.prompt")}</dt>
          <dd className="num mt-0.5 truncate text-fg-muted">{provenance.promptVersion}</dd>
        </div>
      </dl>
      <p className="text-2xs leading-relaxed text-fg-faint">{t("ai.advisory")}</p>
    </div>
  );
}
