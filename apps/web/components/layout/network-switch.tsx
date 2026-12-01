"use client";

import { Segmented } from "@/components/ui/segmented";
import { t } from "@/lib/i18n";
import { setPreferences, usePreferences } from "@/lib/preferences";

export function NetworkSwitch({ size = "sm" }: { size?: "sm" | "md" }) {
  const { network } = usePreferences();
  return (
    <Segmented
      label={t("network.label")}
      hideLabel={size === "sm"}
      size={size}
      value={network}
      onChange={(value) => setPreferences({ network: value })}
      options={[
        { value: "testnet", label: t("network.testnet") },
        { value: "mainnet", label: t("network.mainnet") },
      ]}
    />
  );
}
