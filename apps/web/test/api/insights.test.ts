import { describe, expect, it } from "vitest";
import { GET as insights } from "@/app/api/insights/route";
import { expectOk, getRequest } from "../helpers";

describe("GET /api/insights", () => {
  it("returns detector-backed insights labelled as template text", async () => {
    const data = await expectOk("insights", await insights(getRequest("/api/insights")));
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.items.every((item) => item.text.origin === "template" && item.signals.length > 0)).toBe(true);
    expect(data.counts.high + data.counts.medium + data.counts.low).toBe(data.items.length);
  });

  it("filters by severity", async () => {
    const data = await expectOk("insights", await insights(getRequest("/api/insights?severity=high")));
    expect(data.items.every((item) => item.severity === "high")).toBe(true);
  });
});
