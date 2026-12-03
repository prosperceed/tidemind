import { z } from "zod";
import { IsoDateTimeSchema, NetworkSchema, StellarAccountIdSchema } from "./common";

/** Step 1 of wallet sign-in: ask the server for a one-time message to sign. */
export const WalletChallengeRequestSchema = z.strictObject({
  address: StellarAccountIdSchema,
  network: NetworkSchema.default("mainnet"),
});
export type WalletChallengeRequest = z.infer<typeof WalletChallengeRequestSchema>;

export const WalletChallengeSchema = z.object({
  challengeId: z.uuid(),
  /** Plain text the wallet shows and signs (SEP-53). It never contains a transaction. */
  message: z.string().min(1).max(1000),
  expiresAt: IsoDateTimeSchema,
});
export type WalletChallenge = z.infer<typeof WalletChallengeSchema>;

/** Step 2: return the wallet's SEP-53 signature of that exact message. */
export const WalletVerifyRequestSchema = z.strictObject({
  challengeId: z.uuid(),
  address: StellarAccountIdSchema,
  /** Base64 Ed25519 signature, 64 bytes once decoded. */
  signature: z
    .string()
    .max(200)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, "Expected a base64 signature"),
});
export type WalletVerifyRequest = z.infer<typeof WalletVerifyRequestSchema>;

export const WalletSessionSchema = z.object({
  address: StellarAccountIdSchema,
  network: NetworkSchema,
  signedInAt: IsoDateTimeSchema,
  expiresAt: IsoDateTimeSchema,
  storage: z.enum(["postgres", "memory"]),
});
export type WalletSession = z.infer<typeof WalletSessionSchema>;

export const WalletSessionStateSchema = z.object({
  session: WalletSessionSchema.nullable(),
});
export type WalletSessionState = z.infer<typeof WalletSessionStateSchema>;

export const WalletSignOutSchema = z.object({ ok: z.literal(true) });
