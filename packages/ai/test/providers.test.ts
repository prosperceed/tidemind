import { describe, expect, it, vi } from "vitest";
import { RouteExplanationSchema } from "@tidemind/schemas";
import { GroqProvider, LlmError, MockProvider, OllamaProvider, toStrictJsonSchema } from "../src";
import { VALID_EXPLANATION, chatResponse } from "./helpers";

const request = {
  schemaName: "route_explanation",
  schema: RouteExplanationSchema,
  tier: "fast" as const,
  messages: [{ role: "user" as const, content: "explain" }],
};

describe("toStrictJsonSchema", () => {
  it("closes every object and requires every property", () => {
    const schema = toStrictJsonSchema(RouteExplanationSchema) as { additionalProperties: boolean; required: string[]; properties: { reasons: { items: { additionalProperties: boolean } } } };
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(["summary", "reasons", "risks", "confidence"]);
    expect(schema.properties.reasons.items.additionalProperties).toBe(false);
  });
});

describe("GroqProvider", () => {
  const models = { fast: "model-fast", reasoning: "model-reasoning" };

  it("calls the OpenAI-compatible endpoint with strict JSON schema output", async () => {
    const fetch = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => chatResponse(VALID_EXPLANATION));
    const provider = new GroqProvider({ apiKey: "test-key", models, fetch });
    const result = await provider.complete(request);

    expect(result.data.confidence).toBe("high");
    expect(result.usage.totalTokens).toBe(150);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.groq.com/openai/v1/chat/completions");
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe("model-fast");
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.strict).toBe(true);
    expect((init?.headers as Record<string, string>).authorization).toBe("Bearer test-key");
  });

  it("maps 429 to a rate-limited error with retry-after", async () => {
    const provider = new GroqProvider({
      apiKey: "k",
      models,
      fetch: async () => new Response("{}", { status: 429, headers: { "retry-after": "3" } }),
    });
    const error = await provider.complete(request).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(LlmError);
    expect((error as LlmError).kind).toBe("rate-limited");
    expect((error as LlmError).retryAfterMs).toBe(3000);
  });

  it("rejects output that fails the schema", async () => {
    const provider = new GroqProvider({ apiKey: "k", models, fetch: async () => chatResponse({ summary: "short" }) });
    await expect(provider.complete(request)).rejects.toMatchObject({ kind: "invalid-output" });
  });

  it("rejects output that is not JSON", async () => {
    const provider = new GroqProvider({ apiKey: "k", models, fetch: async () => chatResponse("not json at all") });
    await expect(provider.complete(request)).rejects.toMatchObject({ kind: "invalid-output" });
  });

  it("times out slow requests", async () => {
    const provider = new GroqProvider({
      apiKey: "k",
      models,
      fetch: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    });
    await expect(provider.complete({ ...request, timeoutMs: 20 })).rejects.toMatchObject({ kind: "timeout" });
  });

  it("refuses to start without a key", () => {
    expect(() => new GroqProvider({ apiKey: "", models })).toThrow();
  });
});

describe("OllamaProvider", () => {
  it("passes the schema as `format` and reads token counts", async () => {
    const fetch = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      Response.json({ model: "llama-local", message: { content: JSON.stringify(VALID_EXPLANATION) }, prompt_eval_count: 10, eval_count: 5 }),
    );
    const provider = new OllamaProvider({ baseUrl: "http://localhost:11434/", models: { fast: "a", reasoning: "b" }, fetch });
    const result = await provider.complete(request);
    expect(result.usage.totalTokens).toBe(15);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(String(url)).toBe("http://localhost:11434/api/chat");
    const body = JSON.parse(String(init?.body));
    expect(body.stream).toBe(false);
    expect(body.format.type).toBe("object");
  });

  it("reports an unreachable server as unavailable", async () => {
    const provider = new OllamaProvider({
      baseUrl: "http://localhost:11434",
      models: { fast: "a", reasoning: "b" },
      fetch: async () => {
        throw new TypeError("connect ECONNREFUSED");
      },
    });
    await expect(provider.complete(request)).rejects.toMatchObject({ kind: "unavailable" });
  });
});

describe("MockProvider", () => {
  it("is deterministic and validates its own output", async () => {
    const provider = new MockProvider({ responders: { route_explanation: () => VALID_EXPLANATION } });
    const first = await provider.complete(request);
    const second = await provider.complete(request);
    expect(first.data).toEqual(second.data);
  });

  it("plays scripted failures in order", async () => {
    const provider = new MockProvider({ responders: { route_explanation: () => VALID_EXPLANATION }, failures: ["timeout", "invalid-output"] });
    await expect(provider.complete(request)).rejects.toMatchObject({ kind: "timeout" });
    await expect(provider.complete(request)).rejects.toMatchObject({ kind: "invalid-output" });
    await expect(provider.complete(request)).resolves.toBeTruthy();
  });

  it("fails clearly when no responder is registered", async () => {
    const provider = new MockProvider({ responders: {} });
    await expect(provider.complete(request)).rejects.toMatchObject({ kind: "bad-request" });
  });
});
