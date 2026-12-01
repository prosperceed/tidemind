import { describe, expect, it } from "vitest";
import { constantProductOut, orderbookOut, stableOut, weightedOut } from "@/server/data/pricing/amm";

describe("constantProductOut", () => {
  it("matches x*y=k after the fee", () => {
    const result = constantProductOut(1_000, 1_000, 10, 30);
    const net = 10 * (1 - 0.003);
    expect(result.amountOut).toBeCloseTo((1_000 * net) / (1_000 + net), 10);
    expect(result.feePaid).toBeCloseTo(0.03, 10);
  });

  it("never returns more than the reserve", () => {
    expect(constantProductOut(1_000, 1_000, 1e12, 30).amountOut).toBeLessThan(1_000);
  });

  it("returns zero for zero input", () => {
    expect(constantProductOut(1_000, 1_000, 0, 30).amountOut).toBe(0);
  });
});

describe("weightedOut", () => {
  it("reduces to constant product when weights are equal", () => {
    const weighted = weightedOut(1_000, 0.5, 2_000, 0.5, 10, 30);
    const product = constantProductOut(1_000, 2_000, 10, 30);
    expect(weighted.amountOut).toBeCloseTo(product.amountOut, 9);
  });
});

describe("stableOut", () => {
  it("has far less impact than constant product near the peg", () => {
    const stable = stableOut(1_000_000, 1_000_000, 50_000, 4, 100, 1, 1);
    const product = constantProductOut(1_000_000, 1_000_000, 50_000, 4);
    expect(stable.amountOut).toBeGreaterThan(product.amountOut);
    expect(stable.amountOut).toBeLessThan(50_000);
  });

  it("respects rate normalization for pegs that are not 1:1", () => {
    const result = stableOut(1_000_000, 1_000_000 / 1.08, 100, 0, 100, 1, 1.08);
    expect(result.amountOut).toBeCloseTo(100 / 1.08, 2);
  });
});

describe("orderbookOut", () => {
  it("walks levels and stops when the book runs out", () => {
    const levels = [
      { price: 2, amount: 5 },
      { price: 1.9, amount: 5 },
    ];
    expect(orderbookOut(levels, 7).amountOut).toBeCloseTo(5 * 2 + 2 * 1.9, 10);
    const exhausted = orderbookOut(levels, 20);
    expect(exhausted.filled).toBe(10);
  });
});
