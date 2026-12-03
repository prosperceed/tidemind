import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { VenuesView } from "@/features/venues/venues-view";
import { t } from "@/lib/i18n";

/** Rendered only for a signed-in wallet (see WalletGate), so opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: t("venues.title") };

export default function VenuesPage() {
  return (
    <>
      <PageHeader title={t("venues.title")} description={t("venues.description")} />
      <VenuesView />
    </>
  );
}
