import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { WalletSession } from "@tidemind/schemas";
import { getServerEnv } from "../env";
import { ApiFailure } from "../http/errors";
import { readCookie } from "../http/origin";
import { getWalletAuthStore } from "./registry";
import type { WalletAuthStore, WalletSessionRecord } from "./store";

export const WALLET_SESSION_COOKIE = "tm_wallet_session";
export const WALLET_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const WALLET_SESSION_IDLE_MS = 24 * 60 * 60 * 1000;
const TOUCH_EVERY_MS = 5 * 60 * 1000;

export type WalletContext = { store: WalletAuthStore; session: WalletSessionRecord };

export function hashWalletToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newWalletToken(): string {
  return randomBytes(32).toString("base64url");
}

function cookieAttributes(maxAgeSeconds: number): string {
  const secure = getServerEnv().NODE_ENV === "production" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${secure}`;
}

export function walletSessionCookie(token: string): string {
  return `${WALLET_SESSION_COOKIE}=${token}; ${cookieAttributes(Math.floor(WALLET_SESSION_TTL_MS / 1000))}`;
}

export function clearedWalletSessionCookie(): string {
  return `${WALLET_SESSION_COOKIE}=; ${cookieAttributes(0)}`;
}

export function requireWalletStore(): WalletAuthStore {
  const store = getWalletAuthStore();
  if (!store) {
    throw new ApiFailure("NOT_CONFIGURED", "Wallet sign-in needs a database. Set DATABASE_URL and run pnpm db:migrate.");
  }
  return store;
}

export function toPublicSession(store: WalletAuthStore, session: WalletSessionRecord): WalletSession {
  return {
    address: session.publicKey,
    network: session.network,
    signedInAt: session.createdAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    storage: store.kind,
  };
}

/** The signed-in wallet for this request, or null. Ends expired and idle sessions. */
export async function findWalletSession(request: Request, now = new Date()): Promise<WalletContext | null> {
  const token = readCookie(request, WALLET_SESSION_COOKIE);
  if (!token) return null;
  const store = requireWalletStore();
  const session = await store.findSession(hashWalletToken(token));
  if (!session) return null;
  if (session.expiresAt <= now || now.getTime() - session.lastSeenAt.getTime() > WALLET_SESSION_IDLE_MS) {
    await store.deleteSession(session.tokenHash);
    return null;
  }
  if (now.getTime() - session.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
    await store.touchSession(session.id, now);
  }
  return { store, session };
}

/** Throws UNAUTHORIZED unless the request carries a live wallet session. */
export async function requireWallet(request: Request): Promise<WalletContext> {
  const context = await findWalletSession(request);
  if (!context) throw new ApiFailure("UNAUTHORIZED", "Sign in with your Stellar wallet to continue");
  return context;
}
