"use client";

import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shortAddress } from "@/lib/format";
import { t } from "@/lib/i18n";
import { connectWallet, useWallet } from "@/lib/wallet/store";
import Link from "next/link";

/** Compact wallet status for the top bar. Full details and disconnect live in Settings. */
export function WalletButton() {
  const wallet = useWallet();

  if (wallet.status === "connected") {
    return (
      <Link
        href="/settings#wallet"
        className="inline-flex h-8 items-center gap-2 rounded-md border border-line-strong bg-ink-850 px-2.5 text-xs text-fg hover:border-white/20"
      >
        <span aria-hidden className="size-1.5 rounded-full bg-positive" />
        <span className="num">{shortAddress(wallet.session.address)}</span>
        <span className="sr-only">{t("wallet.connected")}</span>
      </Link>
    );
  }

  return (
    <Button size="sm" onClick={connectWallet} loading={wallet.status === "connecting"} icon={<Wallet aria-hidden className="size-3.5" />}>
      {wallet.status === "connecting" ? t("wallet.connecting") : t("wallet.connect")}
    </Button>
  );
}
