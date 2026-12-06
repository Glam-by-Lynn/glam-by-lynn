import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { TopicToggleGroup } from "../TopicToggleGroup";
import { getTopicLabel, toggleTopic } from "@/lib/classes";

describe("toggleTopic", () => {
  it("adds and removes topics, keeping catalogue order", () => {
    expect(toggleTopic(["airbrush"], "bridal")).toEqual(["bridal", "airbrush"]);
    expect(toggleTopic(["bridal", "airbrush"], "bridal")).toEqual(["airbrush"]);
  });

  it("labels known topics and passes unknown ones through", () => {
    expect(getTopicLabel("eye_makeup")).toBe("Eye Makeup");
    expect(getTopicLabel("mystery")).toBe("mystery");
  });
});

function Harness({ allLabel }: { allLabel?: string }) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <>
      <TopicToggleGroup label="Filter by topic" allLabel={allLabel} selected={selected} onChange={setSelected} />
      <output data-testid="selected">{selected.join(",")}</output>
    </>
  );
}

describe("TopicToggleGroup", () => {
  it("selects several topics and clears them with the All chip", async () => {
    render(<Harness allLabel="All Topics" />);
    const all = screen.getByRole("button", { name: "All Topics" });
    expect(all).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByRole("button", { name: "Airbrush" }));
    await userEvent.click(screen.getByRole("button", { name: "Bridal" }));
    expect(screen.getByTestId("selected")).toHaveTextContent("bridal,airbrush");
    expect(screen.getByRole("button", { name: "Bridal" })).toHaveAttribute("aria-pressed", "true");
    expect(all).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(screen.getByRole("button", { name: "Bridal" }));
    expect(screen.getByTestId("selected")).toHaveTextContent(/^airbrush$/);

    await userEvent.click(all);
    expect(screen.getByTestId("selected")).toBeEmptyDOMElement();
  });

  it("has no All chip when used as a picker", () => {
    render(<Harness />);
    expect(screen.queryByRole("button", { name: "All Topics" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(10);
  });
});
