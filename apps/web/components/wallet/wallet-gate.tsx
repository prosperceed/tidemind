"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, FileSignature, ShieldCheck, Wallet, type LucideIcon } from "lucide-react";
import { GradientMesh } from "@/components/layout/gradient-mesh";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { SkeletonRows } from "@/components/ui/skeleton";
import { t, type MessageKey } from "@/lib/i18n";
import { usePreferences } from "@/lib/preferences";
import type { WalletErrorCode } from "@/lib/wallet/connector";
import { loadWalletSession, signInWithWallet, useWallet, walletConnectorName, type SignInStep } from "@/lib/wallet/store";

const ERROR_MESSAGE: Record<WalletErrorCode, MessageKey> = {
  "not-installed": "wallet.notInstalledBody",
  rejected: "wallet.rejected",
  "invalid-address": "wallet.unknownError",
  "wrong-account": "wallet.wrongAccount",
  "verify-failed": "wallet.verifyFailed",
  "not-configured": "wallet.notConfigured",
  unknown: "wallet.unknownError",
};

const STEP_LABEL: Record<SignInStep, MessageKey> = {
  connect: "signIn.waitingConnect",
  sign: "signIn.waitingSign",
  verify: "signIn.waitingVerify",
};

/**
 * Shows the app only to a signed-in wallet. The server enforces the same rule
 * on every data endpoint; this screen is what a visitor sees instead.
 */
export function WalletGate({ children }: { children: ReactNode }) {
  const wallet = useWallet();

  useEffect(() => {
    void loadWalletSession();
  }, []);

  if (wallet.status === "signed-in") return <>{children}</>;
  return <SignInScreen />;
}

function Step({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint: string }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-md border border-line bg-ink-950/60">
        <Icon aria-hidden className="size-3.5 text-fg-muted" strokeWidth={1.75} />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-medium text-fg">{title}</span>
        <span className="block text-2xs leading-relaxed text-fg-faint">{hint}</span>
      </span>
    </li>
  );
}

function SignInScreen() {
  const wallet = useWallet();
  const { network } = usePreferences();
  const busy = wallet.status === "signing-in";
  const error = wallet.status === "signed-out" ? wallet.error : null;

  return (
    <main id="main" className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-12">
      <GradientMesh variant="soft" />
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" aria-label={t("signIn.back")} className="rounded-md">
            <Logo />
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-md text-xs text-fg-muted hover:text-fg">
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("signIn.back")}
          </Link>
        </div>

        <div className="surface rounded-lg bg-ink-900/80 p-6 backdrop-blur">
          {wallet.status === "checking" ? (
            <div aria-busy="true" aria-label={t("signIn.checking")}>
              <SkeletonRows rows={5} />
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-lg font-medium text-fg">{t("signIn.title")}</h1>
                <p className="mt-1 text-xs leading-relaxed text-fg-muted">{t("signIn.subtitle")}</p>
              </div>

              <ol className="space-y-3">
                <Step icon={Wallet} title={t("signIn.stepConnect", { wallet: walletConnectorName })} hint={t("signIn.stepConnectHint")} />
                <Step icon={FileSignature} title={t("signIn.stepSign")} hint={t("signIn.stepSignHint")} />
                <Step icon={ShieldCheck} title={t("signIn.stepSafe")} hint={t("signIn.stepSafeHint")} />
              </ol>

              {error ? (
                <p role="alert" className="flex gap-2 rounded-md border border-warning/25 bg-warning-soft p-3 text-xs leading-relaxed text-warning">
                  <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    {error === "not-installed" ? <span className="font-medium">{t("wallet.notInstalledTitle")}. </span> : null}
                    {t(ERROR_MESSAGE[error])}
                  </span>
                </p>
              ) : null}

              <Button
                variant="primary"
                className="w-full cursor-pointer"
                loading={busy}
                disabled={busy}
                onClick={() => void signInWithWallet(network)}
                icon={<Wallet aria-hidden className="size-4" />}
              >
                {busy ? t(STEP_LABEL[wallet.step]) : t("signIn.button")}
              </Button>

              <p aria-live="polite" className="sr-only">
                {busy ? t(STEP_LABEL[wallet.step]) : ""}
              </p>

              <p className="border-t border-line pt-4 text-2xs leading-relaxed text-fg-faint">{t("signIn.stored")}</p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
