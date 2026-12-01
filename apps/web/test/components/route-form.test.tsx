// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Asset, Venue } from "@tidemind/schemas";
import { RouteForm, validateRouteForm, type RouteFormValues } from "@/features/routes/route-form";

afterEach(cleanup);

const assets: Asset[] = [
  { id: "xlm", code: "XLM", name: "Stellar Lumens", kind: "native", issuer: null, contractId: null, domain: null, decimals: 7, referencePriceUsd: 0.25 },
  { id: "usdc", code: "USDC", name: "USD Coin", kind: "classic", issuer: null, contractId: null, domain: null, decimals: 7, referencePriceUsd: 1 },
];

const venues: Venue[] = [
  {
    id: "sdex",
    name: "SDEX orderbook",
    kind: "sdex",
    models: ["orderbook"],
    status: "active",
    docsUrl: "https://developers.stellar.org/",
    adapter: { id: "sdex-fixture", mode: "fixture" },
    poolCount: 1,
    tvlUsd: 1,
    volume24hUsd: 1,
  },
];

const values: RouteFormValues = { from: "xlm", to: "usdc", amount: "100", maxHops: "3", slippageBps: 50, venues: ["sdex"] };

describe("validateRouteForm", () => {
  it("accepts a valid form", () => {
    expect(validateRouteForm(values)).toEqual({});
  });

  it("flags bad amounts, identical assets and empty venue lists", () => {
    const errors = validateRouteForm({ ...values, amount: "0", to: "xlm", venues: [] });
    expect(Object.keys(errors).sort()).toEqual(["amount", "to", "venues"]);
  });
});

describe("RouteForm", () => {
  it("shows labelled controls and submits", async () => {
    const onSubmit = vi.fn();
    render(<RouteForm values={values} onChange={() => {}} onSubmit={onSubmit} assets={assets} venues={venues} submitting={false} showErrors={false} />);
    expect(screen.getByLabelText("From")).toHaveValue("xlm");
    expect(screen.getByLabelText("Amount to send")).toHaveValue("100");
    await userEvent.click(screen.getByRole("button", { name: "Find routes" }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("links the amount error to its input", () => {
    render(
      <RouteForm values={{ ...values, amount: "abc" }} onChange={() => {}} onSubmit={() => {}} assets={assets} venues={venues} submitting={false} showErrors />,
    );
    const input = screen.getByLabelText("Amount to send");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText(/positive amount/)).toBeInTheDocument();
  });

  it("swaps the direction", async () => {
    const onChange = vi.fn();
    render(<RouteForm values={values} onChange={onChange} onSubmit={() => {}} assets={assets} venues={venues} submitting={false} showErrors={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Swap direction" }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ from: "usdc", to: "xlm" }));
  });

  it("toggles venues as pressed buttons", async () => {
    const onChange = vi.fn();
    render(<RouteForm values={values} onChange={onChange} onSubmit={() => {}} assets={assets} venues={venues} submitting={false} showErrors={false} />);
    const chip = screen.getByRole("button", { name: "SDEX orderbook" });
    expect(chip).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(chip);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ venues: [] }));
  });
});
