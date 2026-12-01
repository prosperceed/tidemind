import { describe, expect, it } from "vitest";
import { GET as state } from "@/app/api/quoting/route";
import { POST as simulate } from "@/app/api/quoting/simulate/route";
import { expectOk, getRequest, postRequest } from "../helpers";

async function defaults() {
  return (await expectOk("quotingState", await state(getRequest("/api/quoting")))).defaults;
}

describe("GET /api/quoting", () => {
  it("is always in simulation mode", async () => {
    const data = await expectOk("quotingState", await state(getRequest("/api/quoting")));
    expect(data.mode).toBe("simulation");
    expect(data.strategies.length).toBe(3);
  });
});

describe("POST /api/quoting/simulate", () => {
  it("keeps inventory inside the configured limit", async () => {
    const request = await defaults();
    const data = await expectOk("quotingSimulate", await simulate(postRequest("/api/quoting/simulate", request)));
    expect(Math.abs(data.position.inventoryUsd)).toBeLessThanOrEqual(request.limits.maxInventoryUsd * 1.05);
    expect(data.pnlSeries).toHaveLength(96);
  });

  it("halts and quotes nothing when the kill switch is on", async () => {
    const request = await defaults();
    const data = await expectOk(
      "quotingSimulate",
      await simulate(postRequest("/api/quoting/simulate", { ...request, limits: { ...request.limits, killSwitch: true } })),
    );
    expect(data.position.halted).toBe(true);
    expect(data.position.quotes).toEqual([]);
    expect(data.position.fills24h).toBe(0);
  });

  it("clamps the spread to the risk band and reports it", async () => {
    const request = await defaults();
    const data = await expectOk(
      "quotingSimulate",
      await simulate(postRequest("/api/quoting/simulate", { ...request, strategy: { ...request.strategy, baseSpreadBps: 900 } })),
    );
    const band = data.position.limitUsage.find((usage) => usage.key === "spreadBand");
    expect(band?.breached).toBe(true);
    const tightest = Math.min(...data.position.quotes.map((quote) => quote.spreadBps));
    expect(tightest).toBeLessThanOrEqual(request.limits.maxSpreadBps);
  });

  it("rejects limits where min spread exceeds max spread", async () => {
    const request = await defaults();
    const response = await simulate(
      postRequest("/api/quoting/simulate", { ...request, limits: { ...request.limits, minSpreadBps: 400, maxSpreadBps: 100 } }),
    );
    expect(response.status).toBe(422);
  });
});
