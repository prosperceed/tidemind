import "server-only";
import { randomBytes } from "node:crypto";
import type { WalletChallenge, WalletChallengeRequest, WalletSession, WalletVerifyRequest } from "@tidemind/schemas";
import { ApiFailure } from "../http/errors";
import { verifySignedMessage } from "./sep53";
import {
  WALLET_SESSION_TTL_MS,
  findWalletSession,
  hashWalletToken,
  newWalletToken,
  requireWalletStore,
  toPublicSession,
  walletSessionCookie,
  clearedWalletSessionCookie,
} from "./session";
import { decodeAccountId } from "./strkey";

export const CHALLENGE_TTL_MS = 5 * 60 * 1000;

function requestHost(request: Request): string {
  return request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
}

/**
 * The text the wallet shows and signs. It names the site, the address and a
 * one-time nonce, and says plainly that it is not a transaction.
 */
export function challengeMessage(input: { host: string; address: string; network: string; nonce: string; issuedAt: Date; expiresAt: Date }): string {
  return [
    `${input.host} wants you to sign in to Tidemind with your Stellar account:`,
    input.address,
    "",
    "Signing proves you own this address. It is not a transaction and cannot move funds or change your account.",
    "",
    `Network: ${input.network}`,
    `Nonce: ${input.nonce}`,
    `Issued at: ${input.issuedAt.toISOString()}`,
    `Expires at: ${input.expiresAt.toISOString()}`,
  ].join("\n");
}

export async function createChallenge(request: Request, body: WalletChallengeRequest, now = new Date()): Promise<WalletChallenge> {
  if (!decodeAccountId(body.address)) throw new ApiFailure("VALIDATION_FAILED", "That is not a valid Stellar public key");
  const store = requireWalletStore();
  const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS);
  const message = challengeMessage({
    host: requestHost(request),
    address: body.address,
    network: body.network,
    nonce: randomBytes(16).toString("base64url"),
    issuedAt: now,
    expiresAt,
  });
  const challenge = await store.createChallenge({ publicKey: body.address, network: body.network, message, expiresAt }, now);
  return { challengeId: challenge.id, message, expiresAt: expiresAt.toISOString() };
}

/**
 * Checks the wallet's SEP-53 signature of a stored challenge. The challenge is
 * consumed first, so a signature can be used once, even if it fails.
 */
export async function verifyChallenge(body: WalletVerifyRequest, now = new Date()): Promise<{ session: WalletSession; cookie: string }> {
  const store = requireWalletStore();
  const challenge = await store.consumeChallenge(body.challengeId, now);
  if (!challenge) throw new ApiFailure("UNAUTHORIZED", "This sign-in request has expired or was already used. Try again.");
  if (challenge.publicKey !== body.address || !verifySignedMessage(challenge.publicKey, challenge.message, body.signature)) {
    throw new ApiFailure("UNAUTHORIZED", "The signature does not match this wallet. Try again.");
  }

  const profileId = await store.upsertProfile(challenge.publicKey, challenge.network, now);
  const token = newWalletToken();
  const session = await store.createSession(
    { tokenHash: hashWalletToken(token), profileId, expiresAt: new Date(now.getTime() + WALLET_SESSION_TTL_MS) },
    now,
  );
  return { session: toPublicSession(store, session), cookie: walletSessionCookie(token) };
}

export async function currentSession(request: Request): Promise<WalletSession | null> {
  const context = await findWalletSession(request);
  return context ? toPublicSession(context.store, context.session) : null;
}

export async function signOut(request: Request): Promise<string> {
  const context = await findWalletSession(request);
  if (context) await context.store.deleteSession(context.session.tokenHash);
  return clearedWalletSessionCookie();
}
