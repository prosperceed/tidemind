import { z } from "zod";
import { ContractIdSchema, SlugSchema, StellarAccountIdSchema } from "./common";

export const AssetKindSchema = z.enum(["native", "classic", "soroban"]);
export type AssetKind = z.infer<typeof AssetKindSchema>;

export const AssetIdSchema = SlugSchema;
export type AssetId = z.infer<typeof AssetIdSchema>;

export const AssetSchema = z.object({
  id: AssetIdSchema,
  code: z.string().regex(/^[A-Za-z0-9]{1,12}$/),
  name: z.string().min(1).max(80),
  kind: AssetKindSchema,
  /** Classic issuer. Null for the native asset and for fixture assets, which have no real issuer. */
  issuer: StellarAccountIdSchema.nullable(),
  /** Soroban contract (SAC or custom token). Null when unknown. */
  contractId: ContractIdSchema.nullable(),
  domain: z.string().max(253).nullable(),
  decimals: z.number().int().min(0).max(18),
  /** Reference USD price used for analytics only, never for execution. */
  referencePriceUsd: z.number().nonnegative(),
});
export type Asset = z.infer<typeof AssetSchema>;

export const AssetListSchema = z.object({
  items: z.array(AssetSchema),
});
export type AssetList = z.infer<typeof AssetListSchema>;

export const PairIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*~[a-z0-9]+(?:-[a-z0-9]+)*$/, "Expected base~quote");
export type PairId = z.infer<typeof PairIdSchema>;

export function pairId(base: AssetId, quote: AssetId): PairId {
  return `${base}~${quote}`;
}

export function splitPairId(id: PairId): { base: AssetId; quote: AssetId } {
  const [base, quote] = id.split("~");
  if (!base || !quote) {
    throw new Error(`Invalid pair id: ${id}`);
  }
  return { base, quote };
}
