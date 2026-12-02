"use client";

import { useEffect, useState } from "react";
import { CircleOff } from "lucide-react";
import { SkeletonRows } from "@/components/ui/skeleton";
import { formatAmount, shortAddress } from "@/lib/format";
import { t } from "@/lib/i18n";
import { fetchBalances, type WalletBalance } from "@/lib/wallet/balances";

type State = { status: "loading" } | { status: "ready"; balances: WalletBalance[] } | { status: "unfunded" } | { status: "error" };

export function WalletBalances({ address, horizonUrl }: { address: string; horizonUrl: string }) {
  const [state, setState] = useState<{ key: string; value: State }>({ key: "", value: { status: "loading" } });
  const key = `${horizonUrl}|${address}`;

  useEffect(() => {
    const controller = new AbortController();
    fetchBalances(horizonUrl, address, controller.signal)
      .then((balances) => setState({ key, value: balances ? { status: "ready", balances } : { status: "unfunded" } }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ key, value: { status: "error" } });
      });
    return () => controller.abort();
  }, [address, horizonUrl, key]);

  const current: State = state.key === key ? state.value : { status: "loading" };
  const host = new URL(horizonUrl).host;

  return (
    <section aria-labelledby="wallet-balances" aria-busy={current.status === "loading"} className="space-y-2">
      <h3 id="wallet-balances" className="text-xs font-medium text-fg-muted">
        {t("wallet.balances")}
      </h3>
      {current.status === "loading" ? <SkeletonRows rows={3} /> : null}
      {current.status === "unfunded" ? (
        <p className="flex items-center gap-2 text-2xs text-fg-faint">
          <CircleOff aria-hidden className="size-3.5" />
          {t("wallet.unfunded")}
        </p>
      ) : null}
      {current.status === "error" ? <p className="text-2xs text-warning">{t("wallet.balancesError")}</p> : null}
      {current.status === "ready" ? (
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line text-2xs text-fg-faint">
              <th scope="col" className="py-1.5 font-medium">{t("wallet.asset")}</th>
              <th scope="col" className="py-1.5 text-right font-medium">{t("wallet.balance")}</th>
            </tr>
          </thead>
          <tbody>
            {current.balances.map((balance) => (
              <tr key={`${balance.code}-${balance.issuer ?? "native"}`} className="border-b border-line last:border-0">
                <th scope="row" className="py-1.5 font-normal">
                  <span className="text-fg">{balance.code}</span>
                  {balance.issuer ? <span className="num ml-2 text-2xs text-fg-faint">{shortAddress(balance.issuer)}</span> : null}
                </th>
                <td className="num py-1.5 text-right text-fg-muted">{formatAmount(balance.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <p className="text-2xs text-fg-faint">{t("wallet.balancesSource", { host })}</p>
    </section>
  );
}
