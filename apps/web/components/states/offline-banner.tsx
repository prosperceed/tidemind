"use client";

import { WifiOff } from "lucide-react";
import { useOffline } from "next/offline";
import { t } from "@/lib/i18n";

export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 border-b border-warning/25 bg-warning-soft px-4 py-2 text-xs text-warning">
      <WifiOff aria-hidden className="size-3.5" />
      {t("states.offlineBanner")}
    </div>
  );
}
