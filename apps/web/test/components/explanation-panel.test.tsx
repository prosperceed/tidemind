// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExplainRouteResponse } from "@tidemind/schemas";
import { TidemindApiError } from "@tidemind/sdk";
import { ExplanationPanel } from "@/components/ai/explanation-panel";

afterEach(cleanup);

function response(overrides: Partial<ExplainRouteResponse["provenance"]> = {}): ExplainRouteResponse {
  return {
    explanation: {
      summary: "This route splits the order across 2 legs on SDEX.",
      reasons: [
        { title: "Highest output after costs", detail: "It returns the most NGNC." },
        { title: "Split reduces price impact", detail: "Two legs keep impact lower." },
      ],
      risks: ["At least one pool on this route is thin."],
      confidence: "low",
    },
    inputsUsed: [{ label: "Price impact", value: "54.4 bps" }],
    provenance: {
      origin: "model",
      provider: "groq",
      model: "openai/gpt-oss-20b",
      promptVersion: "route-explainer@v1",
      fallbackReason: null,
      generatedAt: "2026-12-01T12:00:00.000Z",
      ...overrides,
    },
  };
}

describe("ExplanationPanel", () => {
  it("prompts for a selection when idle", () => {
    render(<ExplanationPanel state={{ status: "idle" }} onRetry={() => {}} />);
    expect(screen.getByText(/Select a route/)).toBeInTheDocument();
  });

  it("marks itself busy while loading", () => {
    render(<ExplanationPanel state={{ status: "loading" }} onRetry={() => {}} />);
    expect(screen.getByRole("region", { name: "Why this route" })).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Writing an explanation")).toBeInTheDocument();
  });

  it("labels model output as AI-generated and shows provider, model and inputs", () => {
    render(<ExplanationPanel state={{ status: "success", data: response() }} onRetry={() => {}} />);
    expect(screen.getByText("AI-generated")).toBeInTheDocument();
    expect(screen.getByText("groq")).toBeInTheDocument();
    expect(screen.getByText("openai/gpt-oss-20b")).toBeInTheDocument();
    expect(screen.getByText("Based on these inputs")).toBeInTheDocument();
    expect(screen.getByText("54.4 bps")).toBeInTheDocument();
    expect(screen.getByText(/Advisory only/)).toBeInTheDocument();
  });

  it("labels the template fallback and explains why", () => {
    render(
      <ExplanationPanel
        state={{ status: "success", data: response({ origin: "fallback", provider: "template", model: null, fallbackReason: "rate-limited" }) }}
        onRetry={() => {}}
      />,
    );
    expect(screen.getByText("Template")).toBeInTheDocument();
    expect(screen.queryByText("AI-generated")).not.toBeInTheDocument();
    expect(screen.getByText(/rate limited/)).toBeInTheDocument();
  });

  it("tells the user when the mock provider answered", () => {
    render(<ExplanationPanel state={{ status: "success", data: response({ provider: "mock", model: "mock-deterministic" }) }} onRetry={() => {}} />);
    expect(screen.getByText(/offline mock provider/)).toBeInTheDocument();
  });

  it("shows a rate-limit error with a working retry", async () => {
    const onRetry = vi.fn();
    const error = new TidemindApiError({ code: "RATE_LIMITED", message: "slow", retryAfterSeconds: 9 });
    render(<ExplanationPanel state={{ status: "error", error }} onRetry={onRetry} />);
    expect(screen.getByText(/Try again in 9s/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
