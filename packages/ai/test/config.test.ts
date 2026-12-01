import { describe, expect, it } from "vitest";
import { buildProviders, createAiRuntime, parseAiConfig } from "../src";

describe("parseAiConfig", () => {
  it("runs keyless by default", () => {
    const config = parseAiConfig({});
    expect(config.GROQ_API_KEY).toBeUndefined();
    expect(createAiRuntime(config).providerIds).toEqual(["mock"]);
  });

  it("requires model IDs when a Groq key is set", () => {
    expect(() => parseAiConfig({ GROQ_API_KEY: "k" })).toThrow(/GROQ_MODEL_FAST/);
  });

  it("treats empty strings as unset, as in .env.example", () => {
    const config = parseAiConfig({ GROQ_API_KEY: "", GROQ_MODEL_FAST: "", OLLAMA_BASE_URL: "" });
    expect(buildProviders(config)).toEqual([]);
  });

  it("builds providers in the configured order", () => {
    const config = parseAiConfig({
      GROQ_API_KEY: "k",
      GROQ_MODEL_FAST: "f",
      GROQ_MODEL_REASONING: "r",
      OLLAMA_BASE_URL: "http://localhost:11434",
      OLLAMA_MODEL_FAST: "a",
      OLLAMA_MODEL_REASONING: "b",
      AI_PROVIDER_ORDER: "ollama,groq",
    });
    expect(buildProviders(config).map((provider) => provider.id)).toEqual(["ollama", "groq"]);
  });

  it("rejects unknown providers in the order", () => {
    expect(() => parseAiConfig({ AI_PROVIDER_ORDER: "groq,skynet" })).toThrow();
  });
});
