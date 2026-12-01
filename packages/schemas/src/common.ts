import { z } from "zod";

export const NetworkSchema = z.enum(["testnet", "mainnet"]);
export type Network = z.infer<typeof NetworkSchema>;

export const SlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Expected a lowercase slug")
  .max(64);

/** Asset amount as a decimal string with at most 7 fractional digits (Stellar precision). */
export const DecimalStringSchema = z
  .string()
  .regex(/^\d{1,19}(\.\d{1,7})?$/, "Expected a decimal amount with up to 7 decimals");

export const PositiveDecimalStringSchema = DecimalStringSchema.refine(
  (value) => Number(value) > 0,
  "Amount must be greater than zero",
);

export const StellarAccountIdSchema = z
  .string()
  .regex(/^G[A-Z2-7]{55}$/, "Expected a Stellar public key (G...)");

export const ContractIdSchema = z
  .string()
  .regex(/^C[A-Z2-7]{55}$/, "Expected a Soroban contract ID (C...)");

export const IsoDateTimeSchema = z.iso.datetime({ offset: true });

export const SeveritySchema = z.enum(["low", "medium", "high"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const DataSourceSchema = z.enum(["fixture", "live", "mixed"]);
export type DataSource = z.infer<typeof DataSourceSchema>;

export const SortOrderSchema = z.enum(["asc", "desc"]);
export type SortOrder = z.infer<typeof SortOrderSchema>;

export const LabelValueSchema = z.object({
  label: z.string().min(1).max(80),
  value: z.string().min(1).max(120),
});
export type LabelValue = z.infer<typeof LabelValueSchema>;
