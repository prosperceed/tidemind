"use client";

import { AlertTriangle, WifiOff } from "lucide-react";
import type { TidemindApiError } from "@tidemind/sdk";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** Inline notice when a refresh failed but earlier data is still on screen. */
export function StaleError({ error, onRetry }: { error: TidemindApiError; onRetry: () => void }) {
  const offline = error.code === "NETWORK_ERROR";
  const Icon = offline ? WifiOff : AlertTriangle;
  return (
    <div role="status" className="mb-4 flex items-center gap-3 rounded-md border border-warning/25 bg-warning-soft px-3 py-2 text-xs text-warning">
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1">{offline ? t("states.offlineBanner") : error.message}</span>
      <Button size="sm" variant="ghost" onClick={onRetry}>
        {t("common.retry")}
      </Button>
    </div>
  );
}
