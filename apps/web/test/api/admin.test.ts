import { beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "@tidemind/db";
import type { AdminRole } from "@tidemind/schemas";
import { POST as login } from "@/app/api/admin/auth/login/route";
import { POST as logout } from "@/app/api/admin/auth/logout/route";
import { GET as me } from "@/app/api/admin/me/route";
import { POST as changePassword } from "@/app/api/admin/me/password/route";
import { GET as overview } from "@/app/api/admin/overview/route";
import { GET as venues } from "@/app/api/admin/venues/route";
import { POST as override } from "@/app/api/admin/venues/override/route";
import { POST as aiSettings } from "@/app/api/admin/ai/settings/route";
import { POST as createUser, GET as listUsers } from "@/app/api/admin/users/route";
import { POST as updateUser } from "@/app/api/admin/users/update/route";
import { POST as resetPassword } from "@/app/api/admin/users/reset-password/route";
import { GET as audit } from "@/app/api/admin/audit/route";
import { GET as pools } from "@/app/api/pools/route";
import { POST as quote } from "@/app/api/routes/quote/route";
import { POST as explain } from "@/app/api/ai/explain-route/route";
import { MemoryAdminStore } from "@/server/admin/memory-store";
import { setAdminStoreForTests } from "@/server/admin/registry";
import { invalidateRuntimeCaches } from "@/server/admin/runtime";
import { TEST_WALLET_COOKIE, expectOk, readEnvelope } from "../helpers";

const ORIGIN = "http://localhost:3000";
const PASSWORD = "correct horse battery 42";
let store: MemoryAdminStore;
let ipCounter = 0;

type Handler = (request: Request) => Promise<Response>;

function request(path: string, init: { method?: string; body?: unknown; cookie?: string; origin?: string | null; ip?: string } = {}) {
  const headers: Record<string, string> = { host: "localhost:3000", "x-forwarded-for": init.ip ?? "10.1.0.1" };
  if (init.origin !== null) headers.origin = init.origin ?? ORIGIN;
  // Admin endpoints ignore the wallet cookie; the public endpoints these tests call need it.
  headers.cookie = init.cookie ? `${init.cookie}; ${TEST_WALLET_COOKIE}` : TEST_WALLET_COOKIE;
  if (init.body !== undefined) headers["content-type"] = "application/json";
  return new Request(`${ORIGIN}${path}`, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

async function addUser(email: string, role: AdminRole, mustChangePassword = false) {
  return store.createUser({ email, name: email.split("@")[0] ?? email, role, passwordHash: await hashPassword(PASSWORD), mustChangePassword });
}

async function signIn(email: string, password = PASSWORD): Promise<string> {
  ipCounter += 1;
  const response = await login(request("/api/admin/auth/login", { body: { email, password }, ip: `10.2.0.${ipCounter}` }));
  expect(response.status).toBe(200);
  const cookie = response.headers.get("set-cookie") ?? "";
  return cookie.split(";")[0] ?? "";
}

async function call(handler: Handler, path: string, cookie: string, body?: unknown) {
  return handler(request(path, { cookie, body }));
}

beforeEach(() => {
  store = new MemoryAdminStore();
  setAdminStoreForTests(store);
  invalidateRuntimeCaches();
});

describe("admin availability", () => {
  it("reports NOT_CONFIGURED when there is no store", async () => {
    setAdminStoreForTests(null);
    const response = await me(request("/api/admin/me"));
    expect(response.status).toBe(503);
    const body = await readEnvelope("adminMe", response);
    expect(body.ok === false && body.error.code).toBe("NOT_CONFIGURED");
  });
});

describe("sign-in", () => {
  it("sets a hardened session cookie and resolves the admin", async () => {
    await addUser("owner@example.com", "owner");
    const response = await login(request("/api/admin/auth/login", { body: { email: "Owner@Example.com", password: PASSWORD }, ip: "10.3.0.1" }));
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^tm_admin_session=[\w-]{40,};/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Strict");
    const data = await expectOk("adminMe", await me(request("/api/admin/me", { cookie: cookie.split(";")[0] })));
    expect(data.user.email).toBe("owner@example.com");
    expect(data.user).not.toHaveProperty("passwordHash");
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    await addUser("owner@example.com", "owner");
    const wrong = await login(request("/api/admin/auth/login", { body: { email: "owner@example.com", password: "nope" }, ip: "10.3.0.2" }));
    const unknown = await login(request("/api/admin/auth/login", { body: { email: "ghost@example.com", password: "nope" }, ip: "10.3.0.2" }));
    const a = await readEnvelope("adminLogin", wrong);
    const b = await readEnvelope("adminLogin", unknown);
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(a.ok === false && a.error.message).toBe(b.ok === false && b.error.message);
  });

  it("locks an account after five failed attempts", async () => {
    await addUser("owner@example.com", "owner");
    for (let i = 0; i < 5; i += 1) {
      await login(request("/api/admin/auth/login", { body: { email: "owner@example.com", password: "nope" }, ip: "10.3.0.3" }));
    }
    const locked = await login(request("/api/admin/auth/login", { body: { email: "owner@example.com", password: PASSWORD }, ip: "10.3.0.4" }));
    expect(locked.status).toBe(429);
  });

  it("blocks cross-site sign-in attempts", async () => {
    await addUser("owner@example.com", "owner");
    const response = await login(request("/api/admin/auth/login", { body: { email: "owner@example.com", password: PASSWORD }, origin: "https://evil.example" }));
    expect(response.status).toBe(403);
    const missing = await login(request("/api/admin/auth/login", { body: { email: "owner@example.com", password: PASSWORD }, origin: null }));
    expect(missing.status).toBe(403);
  });

  it("rejects requests without a session", async () => {
    expect((await overview(request("/api/admin/overview"))).status).toBe(401);
    expect((await overview(request("/api/admin/overview", { cookie: "tm_admin_session=forged" }))).status).toBe(401);
  });

  it("ends the session on logout", async () => {
    await addUser("owner@example.com", "owner");
    const cookie = await signIn("owner@example.com");
    const response = await call(logout, "/api/admin/auth/logout", cookie, {});
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect((await me(request("/api/admin/me", { cookie }))).status).toBe(401);
  });
});

describe("temporary passwords", () => {
  it("allows only account calls until the password is changed", async () => {
    await addUser("new@example.com", "owner", true);
    const cookie = await signIn("new@example.com");
    expect((await call(overview, "/api/admin/overview", cookie)).status).toBe(403);
    expect((await call(me, "/api/admin/me", cookie)).status).toBe(200);

    const weak = await call(changePassword, "/api/admin/me/password", cookie, { currentPassword: PASSWORD, newPassword: "short" });
    expect(weak.status).toBe(422);
    const wrongCurrent = await call(changePassword, "/api/admin/me/password", cookie, { currentPassword: "nope", newPassword: "a much better passphrase 7" });
    expect(wrongCurrent.status).toBe(422);
    const ok = await call(changePassword, "/api/admin/me/password", cookie, { currentPassword: PASSWORD, newPassword: "a much better passphrase 7" });
    expect(ok.status).toBe(200);
    expect((await call(overview, "/api/admin/overview", cookie)).status).toBe(200);
  });
});

describe("roles", () => {
  it("lets viewers read but not change venues or AI settings", async () => {
    await addUser("viewer@example.com", "viewer");
    const cookie = await signIn("viewer@example.com");
    expect((await call(venues, "/api/admin/venues", cookie)).status).toBe(200);
    expect((await call(override, "/api/admin/venues/override", cookie, { venueId: "soroswap", status: "offline", reason: "test" })).status).toBe(403);
    expect((await call(aiSettings, "/api/admin/ai/settings", cookie, { modelCallsEnabled: false, rateLimitPerMinute: 5 })).status).toBe(403);
    expect((await call(listUsers, "/api/admin/users", cookie)).status).toBe(403);
  });
});

describe("venue overrides", () => {
  it("takes a venue out of routing and puts it back", async () => {
    await addUser("op@example.com", "operator");
    const cookie = await signIn("op@example.com");

    const set = await expectOk(
      "adminVenueOverride",
      await call(override, "/api/admin/venues/override", cookie, { venueId: "sdex", status: "offline", reason: "Investigating stale books" }),
    );
    expect(set.items.find((venue) => venue.id === "sdex")?.effectiveStatus).toBe("offline");

    const publicPools = await expectOk("pools", await pools(request("/api/pools?venue=sdex")));
    expect(publicPools.total).toBe(0);
    const routes = await expectOk("routeQuote", await quote(request("/api/routes/quote", { body: { from: "xlm", to: "usdc", amount: "1000" } })));
    expect(routes.routes.every((route) => !route.venues.includes("sdex"))).toBe(true);

    await call(override, "/api/admin/venues/override", cookie, { venueId: "sdex", status: null });
    expect((await expectOk("pools", await pools(request("/api/pools?venue=sdex")))).total).toBeGreaterThan(0);
  });

  it("requires a reason and a known venue", async () => {
    await addUser("op@example.com", "operator");
    const cookie = await signIn("op@example.com");
    expect((await call(override, "/api/admin/venues/override", cookie, { venueId: "sdex", status: "offline", reason: "" })).status).toBe(422);
    expect((await call(override, "/api/admin/venues/override", cookie, { venueId: "nowhere", status: "offline", reason: "testing" })).status).toBe(404);
  });
});

describe("AI controls", () => {
  it("serves templates when an operator pauses model calls", async () => {
    await addUser("op@example.com", "operator");
    const cookie = await signIn("op@example.com");
    await expectOk("adminAiSettings", await call(aiSettings, "/api/admin/ai/settings", cookie, { modelCallsEnabled: false, rateLimitPerMinute: 30 }));

    const q = await expectOk("routeQuote", await quote(request("/api/routes/quote", { body: { from: "xlm", to: "usdc", amount: "1000" } })));
    const explained = await expectOk(
      "explainRoute",
      await explain(request("/api/ai/explain-route", { body: { quote: q, selectedRouteId: q.bestRouteId }, ip: "10.9.9.9" })),
    );
    expect(explained.provenance).toMatchObject({ origin: "fallback", fallbackReason: "disabled" });
  });
});

describe("user management", () => {
  it("creates an admin whose temporary password works once", async () => {
    await addUser("owner@example.com", "owner");
    const cookie = await signIn("owner@example.com");
    const created = await expectOk("adminCreateUser", await call(createUser, "/api/admin/users", cookie, { email: "Ops@Example.com", name: "Ops", role: "operator" }));
    expect(created.user.email).toBe("ops@example.com");
    expect(created.user.mustChangePassword).toBe(true);
    await signIn("ops@example.com", created.temporaryPassword);

    const duplicate = await call(createUser, "/api/admin/users", cookie, { email: "ops@example.com", name: "Again", role: "viewer" });
    expect(duplicate.status).toBe(409);
  });

  it("protects owners from locking themselves and the last owner out", async () => {
    const owner = await addUser("owner@example.com", "owner");
    const cookie = await signIn("owner@example.com");
    expect((await call(updateUser, "/api/admin/users/update", cookie, { id: owner.id, status: "disabled" })).status).toBe(403);
    expect((await call(resetPassword, "/api/admin/users/reset-password", cookie, { id: owner.id })).status).toBe(403);

    const second = await addUser("second@example.com", "owner");
    const secondCookie = await signIn("second@example.com");
    await expectOk("adminUpdateUser", await call(updateUser, "/api/admin/users/update", secondCookie, { id: owner.id, role: "viewer" }));
    expect((await call(updateUser, "/api/admin/users/update", cookie, { id: second.id, status: "disabled" })).status).toBe(403);
  });

  it("refuses sign-in for a disabled admin, with the generic message", async () => {
    const target = await addUser("gone@example.com", "viewer");
    await store.updateUser(target.id, { status: "disabled" });
    const response = await login(request("/api/admin/auth/login", { body: { email: "gone@example.com", password: PASSWORD }, ip: "10.4.0.1" }));
    expect(response.status).toBe(401);
  });

  it("signs a disabled admin out immediately", async () => {
    await addUser("owner@example.com", "owner");
    const target = await addUser("ops@example.com", "operator");
    const ownerCookie = await signIn("owner@example.com");
    const opsCookie = await signIn("ops@example.com");
    await expectOk("adminUpdateUser", await call(updateUser, "/api/admin/users/update", ownerCookie, { id: target.id, status: "disabled" }));
    expect((await call(me, "/api/admin/me", opsCookie)).status).toBe(401);
  });
});

describe("audit log", () => {
  it("records actions newest first and pages through them", async () => {
    await addUser("owner@example.com", "owner");
    const cookie = await signIn("owner@example.com");
    for (const venueId of ["sdex", "comet", "phoenix"]) {
      await call(override, "/api/admin/venues/override", cookie, { venueId, status: "degraded", reason: "Load testing" });
    }
    const first = await expectOk("adminAudit", await call(audit, "/api/admin/audit?limit=2&action=venue.override_set", cookie));
    expect(first.items.map((entry) => entry.targetId)).toEqual(["phoenix", "comet"]);
    expect(first.nextBefore).not.toBeNull();
    const second = await expectOk("adminAudit", await call(audit, `/api/admin/audit?limit=2&action=venue.override_set&before=${first.nextBefore}`, cookie));
    expect(second.items.map((entry) => entry.targetId)).toEqual(["sdex"]);
    expect(second.nextBefore).toBeNull();

    const all = await expectOk("adminAudit", await call(audit, "/api/admin/audit", cookie));
    expect(all.items.some((entry) => entry.action === "auth.login")).toBe(true);
    expect(JSON.stringify(all)).not.toContain(PASSWORD);
  });
});
