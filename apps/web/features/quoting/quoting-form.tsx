"use client";

import { useId } from "react";
import type { QuotingStrategyId, QuotingStrategyInfo } from "@tidemind/schemas";
import { Field, Input, Select } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { pairLabel } from "@/lib/assets";
import type { MessageKey } from "@/lib/i18n";
import { t } from "@/lib/i18n";

export type StrategyDraft = {
  strategyId: QuotingStrategyId;
  pairId: string;
  baseSpreadBps: string;
  levels: string;
  levelSpacingBps: string;
  orderSizeUsd: string;
  skewFactor: string;
};

export type LimitsDraft = {
  maxInventoryUsd: string;
  maxSkewPct: string;
  maxDailyLossUsd: string;
  maxOrderUsd: string;
  minSpreadBps: string;
  maxSpreadBps: string;
  killSwitch: boolean;
};

export type FieldErrors = Record<string, string>;

type NumberFieldProps = {
  id: string;
  label: MessageKey;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  suffix?: string;
};

function NumberField({ id, label, value, onChange, error, suffix }: NumberFieldProps) {
  return (
    <Field id={id} label={t(label)} error={error}>
      <Input
        id={id}
        inputMode="decimal"
        className="num"
        value={value}
        suffix={suffix}
        invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value.replace(/[^\d.]/g, ""))}
      />
    </Field>
  );
}

type StrategyFormProps = {
  draft: StrategyDraft;
  onChange: (draft: StrategyDraft) => void;
  strategies: QuotingStrategyInfo[];
  pairs: string[];
  errors: FieldErrors;
};

export function StrategyForm({ draft, onChange, strategies, pairs, errors }: StrategyFormProps) {
  const id = useId();
  const set = <K extends keyof StrategyDraft>(key: K, value: StrategyDraft[K]) => onChange({ ...draft, [key]: value });
  const selected = strategies.find((strategy) => strategy.id === draft.strategyId);

  return (
    <div className="space-y-4">
      <Field id={`${id}-strategy`} label={t("quoting.strategy")} hint={selected?.description}>
        <Select id={`${id}-strategy`} value={draft.strategyId} aria-describedby={`${id}-strategy-hint`} onChange={(event) => set("strategyId", event.target.value as QuotingStrategyId)}>
          {strategies.map((strategy) => (
            <option key={strategy.id} value={strategy.id}>
              {strategy.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field id={`${id}-pair`} label={t("quoting.pair")}>
        <Select id={`${id}-pair`} value={draft.pairId} onChange={(event) => set("pairId", event.target.value)}>
          {pairs.map((pair) => (
            <option key={pair} value={pair}>
              {pairLabel(pair)}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <NumberField id={`${id}-spread`} label="quoting.baseSpread" value={draft.baseSpreadBps} onChange={(value) => set("baseSpreadBps", value)} error={errors["strategy.baseSpreadBps"]} />
        <NumberField id={`${id}-levels`} label="quoting.levels" value={draft.levels} onChange={(value) => set("levels", value)} error={errors["strategy.levels"]} />
        <NumberField id={`${id}-spacing`} label="quoting.levelSpacing" value={draft.levelSpacingBps} onChange={(value) => set("levelSpacingBps", value)} error={errors["strategy.levelSpacingBps"]} />
        <NumberField id={`${id}-size`} label="quoting.orderSize" value={draft.orderSizeUsd} onChange={(value) => set("orderSizeUsd", value)} error={errors["strategy.orderSizeUsd"]} />
        <NumberField id={`${id}-skew`} label="quoting.skewFactor" value={draft.skewFactor} onChange={(value) => set("skewFactor", value)} error={errors["strategy.skewFactor"]} />
      </div>
    </div>
  );
}

type LimitsFormProps = {
  draft: LimitsDraft;
  onChange: (draft: LimitsDraft) => void;
  errors: FieldErrors;
};

export function LimitsForm({ draft, onChange, errors }: LimitsFormProps) {
  const id = useId();
  const set = <K extends keyof LimitsDraft>(key: K, value: LimitsDraft[K]) => onChange({ ...draft, [key]: value });

  return (
    <div className="space-y-4">
      <Switch
        id={`${id}-kill`}
        label={t("quoting.killSwitch")}
        description={t("quoting.killSwitchHint")}
        checked={draft.killSwitch}
        onChange={(value) => set("killSwitch", value)}
        tone="negative"
      />
      <div className="grid grid-cols-2 gap-3">
        <NumberField id={`${id}-inv`} label="quoting.maxInventory" value={draft.maxInventoryUsd} onChange={(value) => set("maxInventoryUsd", value)} error={errors["limits.maxInventoryUsd"]} />
        <NumberField id={`${id}-skew`} label="quoting.maxSkew" value={draft.maxSkewPct} onChange={(value) => set("maxSkewPct", value)} error={errors["limits.maxSkewPct"]} />
        <NumberField id={`${id}-loss`} label="quoting.maxDailyLoss" value={draft.maxDailyLossUsd} onChange={(value) => set("maxDailyLossUsd", value)} error={errors["limits.maxDailyLossUsd"]} />
        <NumberField id={`${id}-order`} label="quoting.maxOrder" value={draft.maxOrderUsd} onChange={(value) => set("maxOrderUsd", value)} error={errors["limits.maxOrderUsd"]} />
        <NumberField id={`${id}-min`} label="quoting.minSpread" value={draft.minSpreadBps} onChange={(value) => set("minSpreadBps", value)} error={errors["limits.minSpreadBps"]} />
        <NumberField id={`${id}-max`} label="quoting.maxSpread" value={draft.maxSpreadBps} onChange={(value) => set("maxSpreadBps", value)} error={errors["limits.maxSpreadBps"]} />
      </div>
    </div>
  );
}
