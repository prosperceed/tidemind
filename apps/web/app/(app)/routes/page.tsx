import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { RouteExplorer } from "@/features/routes/route-explorer";
import { t } from "@/lib/i18n";

/** Rendered only for a signed-in wallet (see WalletGate), so opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: t("routes.title") };

export default function RoutesPage() {
  return (
    <>
      <PageHeader title={t("routes.title")} description={t("routes.description")} />
      <RouteExplorer />
    </>
  );
}
