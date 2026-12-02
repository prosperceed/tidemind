"use client";

import { useId } from "react";
import { AlertTriangle, Info, Unplug, Wallet } from "lucide-react";
import { NetworkSwitch } from "@/components/layout/network-switch";
import { ApiErrorState } from "@/components/states/api-error";
import { DataSourceBadge } from "@/components/states/data-source-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { useApiQuery } from "@/lib/api/use-api";
import { locales, t, type Locale } from "@/lib/i18n";
import { setPreferences, usePreferences } from "@/lib/preferences";
import { connectWallet, disconnectWallet, useWallet, walletConnectorName } from "@/lib/wallet/store";
import { WalletBalances } from "./wallet-balances";

export function SettingsView() {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <NetworkPanel />
      <WalletPanel />
      <PreferencesPanel />
      <AiPanel />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 border-b border-line py-2.5 text-xs last:border-0">
      <dt className="text-fg-faint">{label}</dt>
      <dd className="num min-w-0 break-all text-fg-muted">{children}</dd>
    </div>
  );
}

function NetworkPanel() {
  const { network } = usePreferences();
  const info = useApiQuery("network", { network });

  return (
    <Panel title={t("settings.networkTitle")} description={t("settings.networkHint")} actions={<DataSourceBadge source={info.meta?.source} />}>
      <NetworkSwitch size="md" />
      <div className="mt-4">
        {info.data ? (
          <>
            <dl>
              <Row label={t("settings.passphrase")}>{info.data.passphrase}</Row>
              <Row label={t("settings.horizon")}>{info.data.horizonUrl ?? <span className="text-warning">{t("settings.notConfigured")}</span>}</Row>
              <Row label={t("settings.rpc")}>{info.data.rpcUrl ?? <span className="text-warning">{t("settings.notConfigured")}</span>}</Row>
              <Row label={t("settings.dataSource")}>{info.data.dataSource}</Row>
            </dl>
            {info.data.network === "testnet" ? (
              <p className="mt-3 flex gap-2 rounded-md border border-line-strong bg-ink-800 px-3 py-2 text-2xs leading-relaxed text-fg-muted">
                <Info aria-hidden className="mt-0.5 size-3 shrink-0" />
                {t("settings.testnetNotice")}
              </p>
            ) : info.data.dataSource === "live" ? (
              <p className="mt-3 flex gap-2 rounded-md border border-positive/25 bg-positive-soft px-3 py-2 text-2xs leading-relaxed text-positive">
                <Info aria-hidden className="mt-0.5 size-3 shrink-0" />
                {t("settings.liveNotice")}
              </p>
            ) : null}
            {info.data.network === "mainnet" && (!info.data.rpcUrl || !info.data.horizonUrl) ? (
              <p className="mt-3 flex gap-2 rounded-md border border-warning/25 bg-warning-soft px-3 py-2 text-2xs leading-relaxed text-warning">
                <AlertTriangle aria-hidden className="mt-0.5 size-3 shrink-0" />
                {t("settings.mainnetNotice")}
              </p>
            ) : null}
          </>
        ) : info.status === "error" ? (
          <ApiErrorState error={info.error} onRetry={info.refetch} compact />
        ) : (
          <SkeletonRows rows={4} />
        )}
      </div>
    </Panel>
  );
}

function WalletPanel() {
  const wallet = useWallet();
  const { network } = usePreferences();
  const info = useApiQuery("network", { network });
  const horizonUrl = info.data?.horizonUrl ?? null;
  const walletNetwork = wallet.status === "connected" ? wallet.session.walletNetwork : null;
  const mismatch = walletNetwork !== null && walletNetwork.toLowerCase() !== network;

  return (
    <Panel id="wallet" title={t("settings.walletTitle")} description={t("settings.walletHint")}>
      {wallet.status === "connected" ? (
        <div className="space-y-3">
          <dl>
            <Row label={t("wallet.address")}>{wallet.session.address}</Row>
            <Row label={t("wallet.walletNetwork")}>{walletNetwork ?? t("common.none")}</Row>
          </dl>
          {horizonUrl ? <WalletBalances address={wallet.session.address} horizonUrl={horizonUrl} /> : null}
          {mismatch ? (
            <p role="status" className="flex gap-2 rounded-md border border-warning/25 bg-warning-soft px-3 py-2 text-2xs text-warning">
              <AlertTriangle aria-hidden className="mt-0.5 size-3 shrink-0" />
              {t("wallet.networkMismatch", { wallet: walletNetwork ?? "", app: network })}
            </p>
          ) : null}
          <Button size="sm" onClick={disconnectWallet} icon={<Unplug aria-hidden className="size-3.5" />}>
            {t("wallet.disconnect")}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Button onClick={connectWallet} loading={wallet.status === "connecting"} icon={<Wallet aria-hidden className="size-4" />}>
              {wallet.status === "connecting" ? t("wallet.connecting") : t("wallet.connect")}
            </Button>
            <span className="text-2xs text-fg-faint">{walletConnectorName}</span>
          </div>
          {wallet.status === "error" ? (
            <p role="alert" className="rounded-md border border-negative/25 bg-negative-soft px-3 py-2 text-2xs leading-relaxed text-negative">
              {wallet.error === "not-installed" ? (
                <>
                  <span className="font-medium">{t("wallet.notInstalledTitle")}.</span> {t("wallet.notInstalledBody")}
                </>
              ) : wallet.error === "rejected" ? (
                t("wallet.rejected")
              ) : (
                t("states.errorBody")
              )}
            </p>
          ) : null}
        </div>
      )}
      <p className="mt-4 flex gap-2 text-2xs leading-relaxed text-fg-faint">
        <Info aria-hidden className="mt-0.5 size-3 shrink-0" />
        {t("wallet.readOnly")}
      </p>
    </Panel>
  );
}

function PreferencesPanel() {
  const id = useId();
  const preferences = usePreferences();
  return (
    <Panel title={t("settings.preferencesTitle")}>
      <div className="space-y-4">
        <Field id={`${id}-locale`} label={t("settings.language")} hint={t("settings.languageHint")}>
          <Select
            id={`${id}-locale`}
            value={preferences.locale}
            aria-describedby={`${id}-locale-hint`}
            onChange={(event) => setPreferences({ locale: event.target.value as Locale })}
          >
            {Object.entries(locales).map(([value, locale]) => (
              <option key={value} value={value}>
                {locale.label}
              </option>
            ))}
          </Select>
        </Field>
        <Segmented
          label={t("settings.defaultSlippage")}
          value={String(preferences.defaultSlippageBps)}
          onChange={(value) => setPreferences({ defaultSlippageBps: Number(value) })}
          options={[10, 50, 100, 300].map((bps) => ({ value: String(bps), label: `${bps / 100}%` }))}
        />
      </div>
    </Panel>
  );
}

function AiPanel() {
  const health = useApiQuery("health");
  return (
    <Panel title={t("settings.aiTitle")} description={t("settings.aiHint")}>
      {health.data ? (
        <dl>
          <Row label={t("settings.providerChain")}>
            <span className="flex flex-wrap gap-1.5">
              {health.data.ai.providers.map((provider, index) => (
                <Badge key={provider} tone={provider === "mock" ? "warning" : "accent"}>
                  {index + 1}. {provider}
                </Badge>
              ))}
            </span>
          </Row>
          <Row label={t("settings.cache")}>{health.data.ai.cache}</Row>
        </dl>
      ) : health.status === "error" ? (
        <ApiErrorState error={health.error} onRetry={health.refetch} compact />
      ) : (
        <SkeletonRows rows={2} />
      )}
    </Panel>
  );
}
