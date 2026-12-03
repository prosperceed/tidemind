import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsView } from "@/features/settings/settings-view";
import { t } from "@/lib/i18n";

/** Rendered only for a signed-in wallet (see WalletGate), so opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: t("settings.title") };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
      <SettingsView />
    </>
  );
}
