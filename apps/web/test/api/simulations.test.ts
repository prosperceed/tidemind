import { describe, expect, it } from "vitest";
import { POST as simulate } from "@/app/api/simulations/route";
import { expectOk, postRequest } from "../helpers";

const config = {
  strategy: "best-route",
  from: "xlm",
  to: "usdc",
  notionalUsd: 50_000,
  interval: "4h",
  days: 14,
  slippageBps: 50,
  baselineVenueId: "classic-pools",
};

describe("POST /api/simulations", () => {
  it("runs a deterministic fixture backtest", async () => {
    const first = await expectOk("runBacktest", await simulate(postRequest("/api/simulations", config)));
    const second = await expectOk("runBacktest", await simulate(postRequest("/api/simulations", config)));
    expect(first.series).toHaveLength(14 * 6);
    expect(first.dataset.source).toBe("fixture");
    expect(first.summary.avgSlippageBps).toBe(second.summary.avgSlippageBps);
  });

  it("shows the router beating a single-venue baseline", async () => {
    const data = await expectOk("runBacktest", await simulate(postRequest("/api/simulations", config)));
    expect(data.summary.avgSlippageBps).toBeLessThan(data.summary.baselineAvgSlippageBps);
    expect(data.summary.savingsUsd).toBeGreaterThan(0);
  });

  it("rejects an out-of-range period", async () => {
    const response = await simulate(postRequest("/api/simulations", { ...config, days: 400 }));
    expect(response.status).toBe(422);
  });

  it("returns NOT_FOUND for an unknown baseline venue", async () => {
    const response = await simulate(postRequest("/api/simulations", { ...config, baselineVenueId: "nowhere" }));
    expect(response.status).toBe(404);
  });
});
