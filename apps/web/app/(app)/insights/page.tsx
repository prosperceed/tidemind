import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { InsightsView } from "@/features/insights/insights-view";
import { t } from "@/lib/i18n";

/** Rendered only for a signed-in wallet (see WalletGate), so opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: t("insights.title") };

export default function InsightsPage() {
  return (
    <>
      <PageHeader title={t("insights.title")} description={t("insights.description")} />
      <InsightsView />
    </>
  );
}
