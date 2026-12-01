// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { DataSourceBadge } from "@/components/states/data-source-badge";
import { Segmented } from "@/components/ui/segmented";
import { SortableHeader } from "@/components/ui/sortable-header";
import { Switch } from "@/components/ui/switch";

afterEach(cleanup);

describe("DataSourceBadge", () => {
  it("labels fixture data as mock data", () => {
    render(<DataSourceBadge source="fixture" />);
    expect(screen.getByText("Mock data")).toBeInTheDocument();
  });

  it("renders nothing before data loads", () => {
    const { container } = render(<DataSourceBadge source={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});

function SegmentedHarness() {
  const [value, setValue] = useState<"a" | "b" | "c">("a");
  return <Segmented label="Choice" value={value} onChange={setValue} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }, { value: "c", label: "C" }]} />;
}

describe("Segmented", () => {
  it("is a labelled radio group with roving focus", async () => {
    render(<SegmentedHarness />);
    const group = screen.getByRole("radiogroup", { name: "Choice" });
    expect(group).toBeInTheDocument();
    const first = screen.getByRole("radio", { name: "A" });
    expect(first).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "B" })).toHaveAttribute("tabindex", "-1");
    first.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "B" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "B" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "C" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("Switch", () => {
  it("toggles with keyboard and exposes its state", async () => {
    function Harness() {
      const [on, setOn] = useState(false);
      return <Switch id="kill" label="Kill switch" checked={on} onChange={setOn} />;
    }
    render(<Harness />);
    const control = screen.getByRole("switch", { name: "Kill switch" });
    expect(control).toHaveAttribute("aria-checked", "false");
    control.focus();
    await userEvent.keyboard(" ");
    expect(control).toHaveAttribute("aria-checked", "true");
  });
});

describe("SortableHeader", () => {
  it("reports sort state through aria-sort", () => {
    render(
      <table>
        <thead>
          <tr>
            <SortableHeader column="tvl" label="TVL" sort="tvl" order="asc" onSort={() => {}} />
            <SortableHeader column="fee" label="Fee" sort="tvl" order="asc" onSort={() => {}} />
          </tr>
        </thead>
      </table>,
    );
    expect(screen.getByRole("columnheader", { name: /TVL/ })).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByRole("columnheader", { name: /Fee/ })).toHaveAttribute("aria-sort", "none");
  });
});
