import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { DashboardView } from "@/features/dashboard/dashboard-view";
import { t } from "@/lib/i18n";

/** Rendered only for a signed-in wallet (see WalletGate), so opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: t("dashboard.title") };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title={t("dashboard.title")} description={t("dashboard.description")} />
      <DashboardView />
    </>
  );
}
