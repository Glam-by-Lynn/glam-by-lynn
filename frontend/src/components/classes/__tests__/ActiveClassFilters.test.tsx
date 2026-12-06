import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ActiveClassFilters } from "../ActiveClassFilters";

function setup(props: Partial<React.ComponentProps<typeof ActiveClassFilters>> = {}) {
  const handlers = { onRemoveLevel: jest.fn(), onRemoveTopic: jest.fn(), onReset: jest.fn() };
  render(<ActiveClassFilters levelLabel={null} topics={[]} total={2} {...handlers} {...props} />);
  return handlers;
}

describe("ActiveClassFilters", () => {
  it("renders nothing without filters", () => {
    setup();
    expect(screen.queryByRole("region", { name: "Selected filters" })).not.toBeInTheDocument();
  });

  it("shows the match count and a chip per filter", () => {
    setup({ levelLabel: "Advanced", topics: ["editorial", "contouring"] });
    expect(screen.getByText("2 classes match")).toBeInTheDocument();
    for (const name of ["Advanced", "Editorial", "Contouring"]) {
      expect(screen.getByRole("button", { name: `Remove ${name} filter` })).toBeInTheDocument();
    }
  });

  it("uses singular and loading wording", () => {
    const { rerender } = render(
      <ActiveClassFilters topics={["bridal"]} total={1} onRemoveLevel={jest.fn()} onRemoveTopic={jest.fn()} onReset={jest.fn()} />
    );
    expect(screen.getByText("1 class matches")).toBeInTheDocument();
    rerender(
      <ActiveClassFilters topics={["bridal"]} total={null} onRemoveLevel={jest.fn()} onRemoveTopic={jest.fn()} onReset={jest.fn()} />
    );
    expect(screen.getByText("Finding classes…")).toBeInTheDocument();
  });

  it("removes single filters and resets all at once", async () => {
    const h = setup({ levelLabel: "Advanced", topics: ["editorial", "contouring"] });
    await userEvent.click(screen.getByRole("button", { name: "Remove Contouring filter" }));
    expect(h.onRemoveTopic).toHaveBeenCalledWith("contouring");
    await userEvent.click(screen.getByRole("button", { name: "Remove Advanced filter" }));
    expect(h.onRemoveLevel).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Reset all" }));
    expect(h.onReset).toHaveBeenCalledTimes(1);
  });
});
