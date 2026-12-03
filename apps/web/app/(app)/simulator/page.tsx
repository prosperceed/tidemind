import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SimulatorView } from "@/features/simulator/simulator-view";
import { t } from "@/lib/i18n";

/** Rendered only for a signed-in wallet (see WalletGate), so opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: t("simulator.title") };

export default function SimulatorPage() {
  return (
    <>
      <PageHeader title={t("simulator.title")} description={t("simulator.description")} />
      <SimulatorView />
    </>
  );
}
