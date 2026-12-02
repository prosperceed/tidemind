import { describe, expect, it } from "vitest";
import { GET as insights } from "@/app/api/insights/route";
import { expectOk, getRequest } from "../helpers";

describe("GET /api/insights", () => {
  it("labels every insight with where its text came from", async () => {
    const data = await expectOk("insights", await insights(getRequest("/api/insights")));
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.items.every((item) => item.signals.length > 0)).toBe(true);
    const written = data.items.filter((item) => item.text.origin === "model");
    expect(written.length).toBeGreaterThan(0);
    expect(written.length).toBeLessThanOrEqual(6);
    expect(written.every((item) => item.text.provider === "mock" && item.text.promptVersion === "insight-writer@v1")).toBe(true);
    expect(data.items.filter((item) => item.text.origin === "template").every((item) => item.text.provider === "template")).toBe(true);
    expect(data.counts.high + data.counts.medium + data.counts.low).toBe(data.items.length);
  });

  it("keeps template text when an admin pauses model calls", async () => {
    const { saveAiSettings, invalidateRuntimeCaches } = await import("@/server/admin/runtime");
    const { setAdminStoreForTests } = await import("@/server/admin/registry");
    const { MemoryAdminStore } = await import("@/server/admin/memory-store");
    setAdminStoreForTests(new MemoryAdminStore());
    await saveAiSettings({ modelCallsEnabled: false, rateLimitPerMinute: 12 }, "test");
    const data = await expectOk("insights", await insights(getRequest("/api/insights")));
    expect(data.items.every((item) => item.text.origin === "template")).toBe(true);
    setAdminStoreForTests(null);
    invalidateRuntimeCaches();
  });

  it("filters by severity", async () => {
    const data = await expectOk("insights", await insights(getRequest("/api/insights?severity=high")));
    expect(data.items.every((item) => item.severity === "high")).toBe(true);
  });
});
