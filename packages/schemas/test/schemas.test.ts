import { describe, expect, it } from "vitest";
import {
  DecimalStringSchema,
  ErrorEnvelopeSchema,
  ExplainRouteRequestSchema,
  PairIdSchema,
  RiskLimitsSchema,
  RouteExplanationSchema,
  RouteQuoteRequestSchema,
  StellarAccountIdSchema,
  envelope,
  pairId,
  splitPairId,
  HealthSchema,
} from "../src";

describe("DecimalStringSchema", () => {
  it.each(["0", "1", "1.5", "1000000.1234567"])("accepts %s", (value) => {
    expect(DecimalStringSchema.safeParse(value).success).toBe(true);
  });

  it.each(["", "-1", "1.12345678", "1e5", "abc", "1."])("rejects %s", (value) => {
    expect(DecimalStringSchema.safeParse(value).success).toBe(false);
  });
});

describe("pair ids", () => {
  it("round-trips through pairId and splitPairId", () => {
    const id = pairId("xlm", "usdc");
    expect(id).toBe("xlm~usdc");
    expect(splitPairId(id)).toEqual({ base: "xlm", quote: "usdc" });
  });

  it("rejects ids without a separator", () => {
    expect(PairIdSchema.safeParse("xlm-usdc").success).toBe(false);
  });
});

describe("StellarAccountIdSchema", () => {
  it("rejects anything that is not a G address", () => {
    expect(StellarAccountIdSchema.safeParse("CABC").success).toBe(false);
    expect(StellarAccountIdSchema.safeParse(`G${"A".repeat(55)}`).success).toBe(true);
  });
});

describe("RouteQuoteRequestSchema", () => {
  it("applies defaults", () => {
    const parsed = RouteQuoteRequestSchema.parse({ from: "xlm", to: "usdc", amount: "10" });
    expect(parsed).toMatchObject({ mode: "strict-send", maxHops: 3, slippageBps: 50 });
  });

  it("rejects identical assets on the `to` path", () => {
    const result = RouteQuoteRequestSchema.safeParse({ from: "xlm", to: "xlm", amount: "10" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["to"]);
  });

  it("rejects zero amounts", () => {
    expect(RouteQuoteRequestSchema.safeParse({ from: "xlm", to: "usdc", amount: "0" }).success).toBe(false);
  });
});

describe("RiskLimitsSchema", () => {
  const limits = {
    maxInventoryUsd: 1000,
    maxSkewPct: 50,
    maxDailyLossUsd: 100,
    maxOrderUsd: 100,
    minSpreadBps: 10,
    maxSpreadBps: 100,
    killSwitch: false,
  };

  it("accepts consistent limits", () => {
    expect(RiskLimitsSchema.safeParse(limits).success).toBe(true);
  });

  it("rejects an order size above max inventory", () => {
    expect(RiskLimitsSchema.safeParse({ ...limits, maxOrderUsd: 5000 }).success).toBe(false);
  });
});

describe("RouteExplanationSchema", () => {
  it("rejects extra keys, so models cannot smuggle fields through", () => {
    const result = RouteExplanationSchema.safeParse({
      summary: "A summary long enough to pass validation.",
      reasons: [
        { title: "One", detail: "Detail that is long enough." },
        { title: "Two", detail: "Detail that is long enough." },
      ],
      risks: [],
      confidence: "high",
      action: "sign this",
    });
    expect(result.success).toBe(false);
  });
});

describe("ExplainRouteRequestSchema", () => {
  it("requires the selected route to exist in the quote", () => {
    const quote = {
      request: { from: "xlm", to: "usdc", amount: "1", mode: "strict-send", maxHops: 3, slippageBps: 50 },
      midPrice: 0.25,
      routes: [],
      bestRouteId: null,
      quotedAt: "2026-12-01T00:00:00.000Z",
      expiresAt: "2026-12-01T00:00:30.000Z",
    };
    expect(ExplainRouteRequestSchema.safeParse({ quote, selectedRouteId: "route-x" }).success).toBe(false);
  });
});

describe("envelope", () => {
  it("parses both success and error shapes", () => {
    const schema = envelope(HealthSchema);
    const meta = { requestId: "r", generatedAt: "2026-12-01T00:00:00.000Z", source: "fixture", network: "testnet" };
    const data = { status: "ok", version: "0.1.0", dataSource: "fixture", ai: { providers: ["mock"], cache: "memory" } };
    expect(schema.parse({ ok: true, data, meta }).ok).toBe(true);
    const error = { ok: false, error: { code: "NOT_FOUND", message: "nope", requestId: "r" } };
    expect(ErrorEnvelopeSchema.parse(error).error.code).toBe("NOT_FOUND");
  });

  it("rejects unknown error codes", () => {
    expect(ErrorEnvelopeSchema.safeParse({ ok: false, error: { code: "TEAPOT", message: "x", requestId: "r" } }).success).toBe(false);
  });
});
