"use client";

import Link from "next/link";
import { shortAddress } from "@/lib/format";
import { t } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet/store";

/** Signed-in wallet in the top bar. Session details and sign out live in Settings. */
export function WalletButton() {
  const wallet = useWallet();
  if (wallet.status !== "signed-in") return null;
  return (
    <Link
      href="/settings#wallet"
      className="inline-flex h-8 items-center gap-2 rounded-md border border-line-strong bg-ink-850 px-2.5 text-xs text-fg hover:border-white/20"
    >
      <span aria-hidden className="size-1.5 rounded-full bg-positive" />
      <span className="num">{shortAddress(wallet.session.address)}</span>
      <span className="sr-only">{t("wallet.signedInAs", { address: wallet.session.address })}</span>
    </Link>
  );
}
