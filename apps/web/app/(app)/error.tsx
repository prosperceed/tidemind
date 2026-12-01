"use client";

import { AlertTriangle } from "lucide-react";
import { StatusMessage } from "@/components/states/status-message";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="surface rounded-lg">
      <StatusMessage
        icon={AlertTriangle}
        tone="negative"
        role="alert"
        title={t("states.errorTitle")}
        body={t("states.errorBody")}
        action={<Button size="sm" onClick={() => retry()}>{t("common.retry")}</Button>}
      />
    </div>
  );
}
