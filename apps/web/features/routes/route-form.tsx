"use client";

import { useId, type FormEvent } from "react";
import { ArrowDownUp, Search } from "lucide-react";
import type { Asset, Venue } from "@tidemind/schemas";
import { PositiveDecimalStringSchema } from "@tidemind/schemas";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, describedBy } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";

export type RouteFormValues = {
  from: string;
  to: string;
  amount: string;
  maxHops: "1" | "2" | "3";
  slippageBps: number;
  venues: string[];
};

export function validateRouteForm(values: RouteFormValues): Partial<Record<"amount" | "to" | "venues", string>> {
  const errors: Partial<Record<"amount" | "to" | "venues", string>> = {};
  const amount = PositiveDecimalStringSchema.safeParse(values.amount.trim());
  if (!amount.success) errors.amount = t("routes.errors.amount");
  if (values.from === values.to) errors.to = t("routes.errors.sameAsset");
  if (values.venues.length === 0) errors.venues = t("routes.errors.venues");
  return errors;
}

const SLIPPAGE_OPTIONS = [10, 50, 100, 300] as const;

type RouteFormProps = {
  values: RouteFormValues;
  onChange: (values: RouteFormValues) => void;
  onSubmit: () => void;
  assets: readonly Asset[];
  venues: readonly Venue[];
  submitting: boolean;
  showErrors: boolean;
};

export function RouteForm({ values, onChange, onSubmit, assets, venues, submitting, showErrors }: RouteFormProps) {
  const id = useId();
  const errors = showErrors ? validateRouteForm(values) : {};
  const fromCode = assets.find((asset) => asset.id === values.from)?.code ?? "";
  const set = <K extends keyof RouteFormValues>(key: K, value: RouteFormValues[K]) => onChange({ ...values, [key]: value });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  const toggleVenue = (venueId: string) =>
    set("venues", values.venues.includes(venueId) ? values.venues.filter((v) => v !== venueId) : [...values.venues, venueId]);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4" aria-describedby={`${id}-desc`}>
      <p id={`${id}-desc`} className="sr-only">
        {t("routes.description")}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <Field id={`${id}-from`} label={t("routes.from")}>
          <Select id={`${id}-from`} value={values.from} onChange={(event) => set("from", event.target.value)}>
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.code}
              </option>
            ))}
          </Select>
        </Field>
        <Button
          variant="ghost"
          className="mb-0 size-9 px-0"
          aria-label={t("routes.swapAssets")}
          onClick={() => onChange({ ...values, from: values.to, to: values.from })}
          icon={<ArrowDownUp aria-hidden className="size-4 rotate-90" />}
        />
        <Field id={`${id}-to`} label={t("routes.to")}>
          <Select
            id={`${id}-to`}
            value={values.to}
            aria-invalid={Boolean(errors.to) || undefined}
            aria-describedby={describedBy(`${id}-to`, errors.to)}
            onChange={(event) => set("to", event.target.value)}
          >
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.code}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {errors.to ? (
        <p id={`${id}-to-error`} className="-mt-2 text-2xs text-negative">
          {errors.to}
        </p>
      ) : null}

      <Field id={`${id}-amount`} label={t("routes.amount")} error={errors.amount}>
        <Input
          id={`${id}-amount`}
          inputMode="decimal"
          autoComplete="off"
          value={values.amount}
          invalid={Boolean(errors.amount)}
          aria-describedby={describedBy(`${id}-amount`, errors.amount)}
          onChange={(event) => set("amount", event.target.value.replace(/[^\d.]/g, ""))}
          suffix={fromCode}
          className="num"
        />
      </Field>

      <div className="flex flex-wrap gap-4">
        <Segmented
          label={t("routes.maxHops")}
          value={values.maxHops}
          onChange={(value) => set("maxHops", value)}
          options={[
            { value: "1", label: "1" },
            { value: "2", label: "2" },
            { value: "3", label: "3" },
          ]}
        />
        <Segmented
          label={t("routes.slippage")}
          value={String(values.slippageBps)}
          onChange={(value) => set("slippageBps", Number(value))}
          options={SLIPPAGE_OPTIONS.map((bps) => ({ value: String(bps), label: `${bps / 100}%` }))}
        />
      </div>

      <fieldset aria-describedby={errors.venues ? `${id}-venues-error` : undefined}>
        <legend className="mb-1.5 text-xs font-medium text-fg-muted">{t("routes.venues")}</legend>
        <div className="flex flex-wrap gap-1.5">
          {venues.map((venue) => {
            const on = values.venues.includes(venue.id);
            return (
              <button
                key={venue.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleVenue(venue.id)}
                className={cn(
                  "h-7 rounded-md border px-2.5 text-xs transition-colors",
                  on ? "border-accent-line bg-accent-soft text-fg" : "border-line-strong text-fg-faint hover:text-fg-muted",
                )}
              >
                {venue.name}
              </button>
            );
          })}
        </div>
        {errors.venues ? (
          <p id={`${id}-venues-error`} className="mt-1.5 text-2xs text-negative">
            {errors.venues}
          </p>
        ) : null}
      </fieldset>

      <Button type="submit" variant="primary" className="w-full" loading={submitting} icon={<Search aria-hidden className="size-4" />}>
        {submitting ? t("routes.submitting") : t("routes.submit")}
      </Button>
    </form>
  );
}
