import { describe, expect, it } from "vitest";
import { POST as explain } from "@/app/api/ai/explain-route/route";
import { POST as quote } from "@/app/api/routes/quote/route";
import { expectOk, postRequest, readEnvelope } from "../helpers";

async function sampleQuote() {
  return expectOk("routeQuote", await quote(postRequest("/api/routes/quote", { from: "xlm", to: "usdc", amount: "250000" })));
}

describe("POST /api/ai/explain-route", () => {
  it("explains the chosen route with the mock provider when no key is set", async () => {
    const q = await sampleQuote();
    const response = await explain(
      postRequest("/api/ai/explain-route", { quote: q, selectedRouteId: q.bestRouteId }, { "x-forwarded-for": "10.0.0.1" }),
    );
    const data = await expectOk("explainRoute", response);
    expect(data.provenance.provider).toBe("mock");
    expect(data.provenance.origin).toBe("model");
    expect(data.explanation.reasons.length).toBeGreaterThanOrEqual(2);
    expect(data.inputsUsed.map((input) => input.label)).toContain("Price impact");
  });

  it("serves a repeat request from cache", async () => {
    const q = await sampleQuote();
    const send = () =>
      explain(postRequest("/api/ai/explain-route", { quote: q, selectedRouteId: q.bestRouteId }, { "x-forwarded-for": "10.0.0.2" }));
    await send();
    const data = await expectOk("explainRoute", await send());
    expect(data.provenance.origin).toBe("cache");
  });

  it("rejects a selected route that is not in the quote", async () => {
    const q = await sampleQuote();
    const response = await explain(
      postRequest("/api/ai/explain-route", { quote: q, selectedRouteId: "route-missing" }, { "x-forwarded-for": "10.0.0.3" }),
    );
    expect(response.status).toBe(422);
  });

  it("rate limits a single client", async () => {
    const q = await sampleQuote();
    const statuses: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      const response = await explain(
        postRequest("/api/ai/explain-route", { quote: q, selectedRouteId: q.bestRouteId }, { "x-forwarded-for": "10.0.0.9" }),
      );
      statuses.push(response.status);
    }
    expect(statuses).toContain(429);
    const limited = await explain(
      postRequest("/api/ai/explain-route", { quote: q, selectedRouteId: q.bestRouteId }, { "x-forwarded-for": "10.0.0.9" }),
    );
    expect(limited.headers.get("retry-after")).not.toBeNull();
    const body = await readEnvelope("explainRoute", limited);
    expect(body.ok === false && body.error.code).toBe("RATE_LIMITED");
  });
});
