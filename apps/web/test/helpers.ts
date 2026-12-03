import { endpoints, envelope, type EndpointName, type EndpointResponse } from "@tidemind/schemas";
import { MemoryWalletAuthStore } from "@/server/wallet/memory-store";
import { setWalletAuthStoreForTests } from "@/server/wallet/registry";
import { WALLET_SESSION_COOKIE, WALLET_SESSION_TTL_MS, hashWalletToken } from "@/server/wallet/session";

const BASE = "http://localhost:3000";

/** Public key of the wallet every helper request is signed in as. */
export const TEST_WALLET_ADDRESS = "GBXFXNDLV4LSWA4VB7YIL5GBD7BVNR22SGBTDKMO2SBZZHDXSKZYCP7L";
const TEST_WALLET_TOKEN = "test-wallet-session-token";
export const TEST_WALLET_COOKIE = `${WALLET_SESSION_COOKIE}=${TEST_WALLET_TOKEN}`;

/**
 * Puts a fresh in-memory wallet store in place with one signed-in session, so
 * requests built by getRequest/postRequest pass the wallet gate. Returns the
 * store for tests that inspect it.
 */
export async function signInTestWallet(): Promise<MemoryWalletAuthStore> {
  const store = new MemoryWalletAuthStore();
  const now = new Date();
  const profileId = await store.upsertProfile(TEST_WALLET_ADDRESS, "mainnet", now);
  await store.createSession(
    { tokenHash: hashWalletToken(TEST_WALLET_TOKEN), profileId, expiresAt: new Date(now.getTime() + WALLET_SESSION_TTL_MS) },
    now,
  );
  setWalletAuthStoreForTests(store);
  return store;
}

await signInTestWallet();

function withSession(headers: HeadersInit | undefined): Headers {
  const merged = new Headers(headers);
  if (!merged.has("cookie")) merged.set("cookie", TEST_WALLET_COOKIE);
  return merged;
}

/** GET as the signed-in test wallet. Pass a cookie header to override. */
export function getRequest(path: string, init: RequestInit = {}): Request {
  return new Request(`${BASE}${path}`, { method: "GET", ...init, headers: withSession(init.headers) });
}

/** POST as the signed-in test wallet. Pass a cookie header to override. */
export function postRequest(path: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: withSession({ "content-type": "application/json", ...headers }),
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** A request with no wallet session. */
export function anonymousRequest(path: string, init: RequestInit = {}): Request {
  return new Request(`${BASE}${path}`, { method: "GET", ...init });
}

/** Parses a handler response against the endpoint's envelope schema. */
export async function readEnvelope<N extends EndpointName>(name: N, response: Response) {
  const json: unknown = await response.json();
  const parsed = envelope(endpoints[name].response).parse(json);
  return parsed as
    | { ok: true; data: EndpointResponse<N>; meta: { source: string; requestId: string; network: string } }
    | { ok: false; error: { code: string; message: string; details?: { path: string }[]; retryAfterSeconds?: number } };
}

export async function expectOk<N extends EndpointName>(name: N, response: Response): Promise<EndpointResponse<N>> {
  const body = await readEnvelope(name, response);
  if (!body.ok) throw new Error(`Expected ok response, got ${body.error.code}: ${body.error.message}`);
  return body.data;
}
