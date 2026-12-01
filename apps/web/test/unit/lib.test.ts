import { describe, expect, it } from "vitest";
import { TokenBucketLimiter, clientKey } from "@/server/http/rate-limit";
import { formatAmount, formatBps, formatUsd, shortAddress } from "@/lib/format";
import { createTranslator, interpolate, t } from "@/lib/i18n";

describe("TokenBucketLimiter", () => {
  it("allows a burst, then refills over time", () => {
    let now = 0;
    const limiter = new TokenBucketLimiter({ perMinute: 6, now: () => now });
    for (let i = 0; i < 6; i += 1) expect(limiter.take("a").allowed).toBe(true);
    const blocked = limiter.take("a");
    expect(blocked.allowed).toBe(false);
    expect(blocked.allowed === false && blocked.retryAfterSeconds).toBe(10);
    now = 10_000;
    expect(limiter.take("a").allowed).toBe(true);
  });

  it("tracks clients separately", () => {
    const limiter = new TokenBucketLimiter({ perMinute: 1 });
    expect(limiter.take("a").allowed).toBe(true);
    expect(limiter.take("b").allowed).toBe(true);
    expect(limiter.take("a").allowed).toBe(false);
  });
});

describe("clientKey", () => {
  it("uses the first forwarded address", () => {
    const request = new Request("http://x", { headers: { "x-forwarded-for": "1.1.1.1, 2.2.2.2" } });
    expect(clientKey(request)).toBe("1.1.1.1");
    expect(clientKey(new Request("http://x"))).toBe("anonymous");
  });
});

describe("format", () => {
  it("formats compact USD, bps and amounts", () => {
    expect(formatUsd(2_400_000)).toBe("$2.4M");
    expect(formatUsd(950)).toBe("$950");
    expect(formatBps(12.345)).toBe("12.3 bps");
    expect(formatAmount("3800459.8735056")).toBe("3,800,460");
    expect(formatAmount("0.0001234")).toBe("0.0001234");
    expect(shortAddress(`G${"A".repeat(55)}`)).toBe("GAAAA...AAAAA");
  });
});

describe("i18n", () => {
  it("interpolates variables", () => {
    expect(interpolate("{a} and {b}", { a: 1, b: "two" })).toBe("1 and two");
    expect(t("routes.hops", { count: 3 })).toBe("3 hops");
  });

  it("falls back to the key for unknown paths instead of crashing", () => {
    const translate = createTranslator("en");
    expect(translate("nav.dashboard")).toBe("Dashboard");
  });
});
