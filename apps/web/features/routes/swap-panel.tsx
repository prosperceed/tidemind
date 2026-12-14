"use client";

import { useRef, useState } from "react";
import { ArrowLeftRight, CheckCircle2, CircleAlert, CircleX, ExternalLink, ShieldCheck, TriangleAlert } from "lucide-react";
import { EXECUTABLE_VENUES, type Asset, type RouteCandidate, type RouteQuoteRequestInput, type SwapCheck, type SwapPreparation, type SwapResult } from "@tidemind/schemas";
import { TidemindApiError } from "@tidemind/sdk";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SkeletonRows } from "@/components/ui/skeleton";
import { useApiQuery, useClient } from "@/lib/api/use-api";
import { assetCode } from "@/lib/assets";
import { formatAmount, formatBps } from "@/lib/format";
import { t } from "@/lib/i18n";
import { useNow } from "@/lib/use-now";
import { signTransactionWithWallet, walletErrorCode } from "@/lib/wallet/store";

type Phase =
  | { status: "closed" }
  | { status: "preparing" }
  | { status: "review"; preparation: SwapPreparation }
  | { status: "signing"; preparation: SwapPreparation }
  | { status: "submitting"; preparation: SwapPreparation }
  | { status: "done"; result: SwapResult }
  | { status: "failed"; message: string; preparation: SwapPreparation | null };

/** Fee rate as a percentage, for example 30 bps as "0.3%". */
function feePercent(bps: number): string {
  return `${bps / 100}%`;
}

function errorMessage(error: unknown): string {
  if (error instanceof TidemindApiError) return error.message;
  const code = walletErrorCode(error);
  if (code === "rejected") return t("swap.rejected");
  if (code === "wrong-account") return t("swap.wrongAccount");
  return t("wallet.unknownError");
}

/**
 * Executes the selected route: prepares the transaction on the server, shows
 * every number and check, asks the wallet to sign, then submits. Shown only
 * when the server allows swaps and every hop is on an executable venue.
 */
export function SwapPanel({ route, request, assets }: { route: RouteCandidate; request: RouteQuoteRequestInput; assets: readonly Asset[] }) {
  const config = useApiQuery("swapConfig");
  const { client } = useClient();
  const [phase, setPhase] = useState<Phase>({ status: "closed" });
  const controller = useRef<AbortController | null>(null);

  const executable = route.venues.every((venue) => (EXECUTABLE_VENUES as readonly string[]).includes(venue));

  if (!config.data) return null;
  if (!config.data.enabled) {
    const reason = config.data.reason;
    return <Note>{reason === "network" ? t("swap.network") : reason === "misconfigured" ? t("swap.misconfigured") : t("swap.disabled")}</Note>;
  }
  if (!executable) return <Note>{t("swap.notExecutable")}</Note>;

  const prepare = async () => {
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setPhase({ status: "preparing" });
    try {
      const { data } = await client.call("swapPrepare", { body: { quote: request, routeId: route.id }, signal: next.signal });
      if (!next.signal.aborted) setPhase({ status: "review", preparation: data });
    } catch (error) {
      if (!next.signal.aborted) setPhase({ status: "failed", message: errorMessage(error), preparation: null });
    }
  };

  const sign = async (preparation: SwapPreparation) => {
    if (!preparation.xdr) return;
    setPhase({ status: "signing", preparation });
    let signedXdr: string;
    try {
      signedXdr = await signTransactionWithWallet(preparation.xdr, preparation.networkPassphrase);
    } catch (error) {
      setPhase({ status: "failed", message: errorMessage(error), preparation });
      return;
    }
    setPhase({ status: "submitting", preparation });
    try {
      const { data } = await client.call("swapSubmit", { body: { preparationId: preparation.preparationId, signedXdr } });
      setPhase({ status: "done", result: data });
    } catch (error) {
      setPhase({ status: "failed", message: errorMessage(error), preparation });
    }
  };

  const close = () => {
    controller.current?.abort();
    setPhase({ status: "closed" });
  };
  const busy = phase.status === "signing" || phase.status === "submitting";

  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line pb-4">
      <Button variant="primary" onClick={() => void prepare()} icon={<ArrowLeftRight aria-hidden className="size-4" />}>
        {t("swap.review")}
      </Button>
      {config.data.feeBps > 0 ? <p className="text-2xs text-fg-faint">{t("swap.feeNote", { bps: feePercent(config.data.feeBps) })}</p> : null}

      <Dialog
        open={phase.status !== "closed"}
        onClose={close}
        dismissible={!busy}
        title={phase.status === "done" ? t("swap.successTitle") : phase.status === "failed" ? t("swap.failedTitle") : t("swap.dialogTitle")}
        description={phase.status === "review" || phase.status === "preparing" ? t("swap.dialogBody") : undefined}
        footer={<Footer phase={phase} onClose={close} onPrepare={() => void prepare()} onSign={(preparation) => void sign(preparation)} />}
      >
        <DialogBody phase={phase} assets={assets} />
      </Dialog>
    </div>
  );
}

function Footer({
  phase,
  onClose,
  onPrepare,
  onSign,
}: {
  phase: Phase;
  onClose: () => void;
  onPrepare: () => void;
  onSign: (preparation: SwapPreparation) => void;
}) {
  const now = useNow(1_000);
  if (phase.status === "done") return <Button onClick={onClose}>{t("swap.close")}</Button>;
  if (phase.status === "failed") {
    return (
      <>
        <Button variant="ghost" onClick={onClose}>
          {t("swap.close")}
        </Button>
        <Button onClick={onPrepare}>{t("swap.prepareAgain")}</Button>
      </>
    );
  }
  const preparation = "preparation" in phase ? phase.preparation : null;
  const expired = preparation ? now >= Date.parse(preparation.expiresAt) : false;
  const busy = phase.status === "signing" || phase.status === "submitting";
  return (
    <>
      <Button variant="ghost" onClick={onClose} disabled={busy}>
        {t("swap.cancel")}
      </Button>
      {expired && phase.status === "review" ? (
        <Button onClick={onPrepare}>{t("swap.prepareAgain")}</Button>
      ) : (
        <Button
          variant="primary"
          loading={busy || phase.status === "preparing"}
          disabled={!preparation?.canSubmit || phase.status !== "review"}
          onClick={() => preparation && onSign(preparation)}
        >
          {phase.status === "signing" ? t("swap.signing") : phase.status === "submitting" ? t("swap.submitting") : t("swap.sign")}
        </Button>
      )}
    </>
  );
}

function DialogBody({ phase, assets }: { phase: Phase; assets: readonly Asset[] }) {
  if (phase.status === "closed") return null;
  if (phase.status === "preparing") {
    return (
      <div aria-busy="true" aria-label={t("swap.preparing")} className="space-y-3">
        <p className="text-xs text-fg-muted">{t("swap.preparing")}</p>
        <SkeletonRows rows={5} />
      </div>
    );
  }
  if (phase.status === "done") {
    return (
      <div role="status" className="space-y-3">
        <p className="flex items-center gap-2 text-sm text-fg">
          <CheckCircle2 aria-hidden className="size-4 text-positive" />
          {t("swap.successBody", { ledger: String(phase.result.ledger) })}
        </p>
        <p className="num break-all text-2xs text-fg-faint">{phase.result.hash}</p>
        <a
          href={phase.result.transactionUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-accent hover:underline"
        >
          {t("swap.viewTransaction")}
          <ExternalLink aria-hidden className="size-3" />
        </a>
      </div>
    );
  }
  if (phase.status === "failed") {
    return (
      <div className="space-y-4">
        <p role="alert" className="flex gap-2 rounded-md border border-negative/25 bg-negative-soft px-3 py-2.5 text-xs leading-relaxed text-negative">
          <CircleX aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {phase.message}
        </p>
        {phase.preparation ? <Checks checks={phase.preparation.checks} /> : null}
      </div>
    );
  }
  return <Review preparation={phase.preparation} assets={assets} />;
}

function Review({ preparation, assets }: { preparation: SwapPreparation; assets: readonly Asset[] }) {
  const now = useNow(1_000);
  const from = assetCode(preparation.from, assets);
  const to = assetCode(preparation.to, assets);
  const secondsLeft = Math.max(0, Math.floor((Date.parse(preparation.expiresAt) - now) / 1000));
  const fee = preparation.fee;

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 gap-x-4 text-xs sm:grid-cols-2">
        <Line label={t("swap.youPay")} value={`${formatAmount(preparation.amountIn)} ${from}`} />
        <Line label={t("swap.youReceive")} value={`${formatAmount(preparation.expectedOut)} ${to}`} />
        <Line label={t("swap.minReceived")} value={`${formatAmount(preparation.minOut)} ${to}`} strong />
        <Line label={t("swap.priceImpact")} value={formatBps(preparation.priceImpactBps)} />
        <Line
          label={t("swap.tidemindFee")}
          value={fee.waived ? t("swap.feeWaived") : `${formatAmount(fee.amount)} ${from} (${feePercent(fee.bps)})`}
          hint={fee.waived ? t(`swap.feeWaivedReason.${fee.waived}`) : undefined}
        />
        <Line label={t("swap.networkFee")} value={`${preparation.networkFeeXlm} XLM`} />
        <Line label={t("swap.expires")} value={secondsLeft > 0 ? t("swap.expiresIn", { seconds: String(secondsLeft) }) : t("swap.expired")} />
      </dl>

      <section aria-labelledby="swap-legs">
        <h3 id="swap-legs" className="mb-1.5 text-2xs font-medium text-fg-muted">
          {t("swap.legs")}
        </h3>
        <ul className="space-y-1 text-2xs text-fg-muted">
          {preparation.legs.map((leg, index) => (
            <li key={index} className="num">
              {t("swap.legLine", {
                send: formatAmount(leg.sendAmount),
                from,
                path: leg.path.length > 0 ? leg.path.map((id) => assetCode(id, assets)).join(" > ") : t("swap.direct"),
                min: formatAmount(leg.minOut),
                to,
              })}
            </li>
          ))}
        </ul>
      </section>

      <Checks checks={preparation.checks} />

      <div className="space-y-1.5 border-t border-line pt-3 text-2xs leading-relaxed text-fg-faint">
        <p>{t("swap.atomic")}</p>
        <p className="flex gap-1.5">
          <ShieldCheck aria-hidden className="mt-0.5 size-3 shrink-0" />
          {t("swap.noCustody")}
        </p>
      </div>
    </div>
  );
}

function Line({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-1.5">
      <dt className="text-fg-faint">{label}</dt>
      <dd className={strong ? "num text-right font-medium text-fg" : "num text-right text-fg-muted"}>
        {value}
        {hint ? <span className="block text-2xs font-normal text-fg-faint">{hint}</span> : null}
      </dd>
    </div>
  );
}

const CHECK_ICON = { pass: CheckCircle2, warn: TriangleAlert, fail: CircleAlert } as const;
const CHECK_TONE = { pass: "text-positive", warn: "text-warning", fail: "text-negative" } as const;

function Checks({ checks }: { checks: SwapCheck[] }) {
  return (
    <section aria-labelledby="swap-checks">
      <h3 id="swap-checks" className="mb-1.5 text-2xs font-medium text-fg-muted">
        {t("swap.checks")}
      </h3>
      <ul className="space-y-1.5">
        {checks.map((check, index) => {
          const Icon = CHECK_ICON[check.status];
          return (
            <li key={`${check.id}-${index}`} className="flex gap-2 text-2xs leading-relaxed text-fg-muted">
              <Icon aria-hidden className={`mt-0.5 size-3 shrink-0 ${CHECK_TONE[check.status]}`} />
              <span>
                <span className="sr-only">{check.status}: </span>
                {check.message}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Note({ children }: { children: string }) {
  return <p className="mb-5 border-b border-line pb-4 text-2xs leading-relaxed text-fg-faint">{children}</p>;
}
