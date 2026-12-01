"use client";

import { AlertTriangle, Clock, FileWarning, SearchX, WifiOff } from "lucide-react";
import type { TidemindApiError } from "@tidemind/sdk";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { StatusMessage } from "./status-message";

type ApiErrorStateProps = {
  error: TidemindApiError;
  onRetry?: () => void;
  compact?: boolean;
};

/** Maps a typed API error to the right state: offline, rate limited, not found or generic. */
export function ApiErrorState({ error, onRetry, compact }: ApiErrorStateProps) {
  const retry = onRetry ? (
    <Button size="sm" onClick={onRetry}>
      {t("common.retry")}
    </Button>
  ) : null;
  const reference = error.requestId ? (
    <span className="num mt-1 block text-2xs text-fg-faint">{t("common.requestId", { id: error.requestId.slice(0, 8) })}</span>
  ) : null;

  switch (error.code) {
    case "NETWORK_ERROR":
      return <StatusMessage icon={WifiOff} tone="warning" title={t("states.offlineTitle")} body={t("states.offlineBody")} action={retry} compact={compact} />;
    case "RATE_LIMITED":
      return (
        <StatusMessage
          icon={Clock}
          tone="warning"
          title={t("states.rateLimitedTitle")}
          body={t("states.rateLimitedBody", { seconds: error.retryAfterSeconds ?? 30 })}
          action={retry}
          compact={compact}
        />
      );
    case "NOT_FOUND":
      return <StatusMessage icon={SearchX} title={t("states.notFoundTitle")} body={error.message} compact={compact} />;
    case "INVALID_RESPONSE":
      return (
        <StatusMessage
          icon={FileWarning}
          tone="negative"
          role="alert"
          title={t("states.invalidResponseTitle")}
          body={
            <>
              {t("states.invalidResponseBody")}
              {reference}
            </>
          }
          action={retry}
          compact={compact}
        />
      );
    default:
      return (
        <StatusMessage
          icon={AlertTriangle}
          tone="negative"
          role="alert"
          title={t("states.errorTitle")}
          body={
            <>
              {error.message || t("states.errorBody")}
              {reference}
            </>
          }
          action={retry}
          compact={compact}
        />
      );
  }
}
