import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { QuotingConsole } from "@/features/quoting/quoting-console";
import { t } from "@/lib/i18n";

/** Rendered only for a signed-in wallet (see WalletGate), so opted out of instant-navigation validation. */
export const instant = false;

export const metadata: Metadata = { title: t("quoting.title") };

export default function QuotingPage() {
  return (
    <>
      <PageHeader title={t("quoting.title")} description={t("quoting.description")} />
      <QuotingConsole />
    </>
  );
}
