import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { Table, type Column } from "./Table";

interface Row {
  id: number;
  name: string;
  amount: number;
  stage: number;
  stageName: string;
}
const rows: Row[] = [
  { id: 1, name: "Beta Spa", amount: 300, stage: 2, stageName: "Proposal" },
  { id: 2, name: "alpha Hotel", amount: 1200, stage: 0, stageName: "New" },
  { id: 3, name: "Gamma Cafe", amount: 50, stage: 4, stageName: "Won" },
];
const columns: Column<Row>[] = [
  { id: "name", header: "Name", sortValue: (r) => r.name, search: (r) => r.name, cell: (r) => r.name },
  { id: "amount", header: "Amount", numeric: true, sortValue: (r) => r.amount, cell: (r) => String(r.amount) },
  { id: "stage", header: "Stage", sortValue: (r) => r.stage, search: (r) => r.stageName, cell: (r) => r.stageName },
];

function Url() {
  const loc = useLocation();
  return <output data-testid="url">{loc.search}</output>;
}
function setup(initial = "/") {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <Table
        label="things"
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        defaultSort={{ id: "name", desc: false }}
        searchPlaceholder="Search"
        emptyMessage="Nothing yet."
      />
      <Url />
    </MemoryRouter>,
  );
}
const names = () =>
  within(screen.getByRole("table")).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);

test("default sort is applied, ignoring case", () => {
  setup();
  expect(names()).toEqual(["alpha Hotel", "Beta Spa", "Gamma Cafe"]);
});

test("clicking a heading sorts numbers as numbers: ascending, descending, then default", async () => {
  const user = userEvent.setup();
  setup();
  await user.click(screen.getByRole("button", { name: /Amount/ }));
  expect(names()).toEqual(["Gamma Cafe", "Beta Spa", "alpha Hotel"]);
  await user.click(screen.getByRole("button", { name: /Amount/ }));
  expect(names()).toEqual(["alpha Hotel", "Beta Spa", "Gamma Cafe"]); // 1200, 300, 50
  await user.click(screen.getByRole("button", { name: /Amount/ }));
  expect(screen.getByTestId("url")).toHaveTextContent("");
  expect(names()).toEqual(["alpha Hotel", "Beta Spa", "Gamma Cafe"]);
});

test("sorts by stage order, not stage name", async () => {
  const user = userEvent.setup();
  setup();
  await user.click(screen.getByRole("button", { name: /Stage/ }));
  expect(names()).toEqual(["alpha Hotel", "Beta Spa", "Gamma Cafe"]);
  await user.click(screen.getByRole("button", { name: /Stage/ }));
  expect(names()).toEqual(["Gamma Cafe", "Beta Spa", "alpha Hotel"]);
});

test("search ignores case, covers searched columns, and is kept in the URL", async () => {
  const user = userEvent.setup();
  setup();
  await user.type(screen.getByRole("searchbox", { name: "Search things" }), "WON");
  expect(names()).toEqual(["Gamma Cafe"]);
  expect(screen.getByTestId("url")).toHaveTextContent("?q=WON");
});

test("no match offers to clear the search", async () => {
  const user = userEvent.setup();
  setup("/?q=zzz");
  expect(screen.getByText(/Nothing matches/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Clear search" }));
  expect(names()).toHaveLength(3);
});

// Regression: opening a side panel re-renders the page that holds the table. A sorting state that was a
// new array on every render made TanStack Table queue a page-index reset each time, an endless loop that
// froze the browser.
test("a parent re-render does not start a render loop", async () => {
  const user = userEvent.setup();
  let renders = 0;
  const counted: Column<Row>[] = [
    { ...columns[0], cell: (r) => { renders += 1; return r.name; } },
    ...columns.slice(1),
  ];
  function Parent() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>Open panel</button>
        {open ? <p>Panel open</p> : null}
        <Table
          label="things"
          rows={rows}
          columns={counted}
          rowKey={(r) => r.id}
          defaultSort={{ id: "name", desc: false }}
          searchPlaceholder="Search"
          emptyMessage="Nothing yet."
        />
      </>
    );
  }
  render(
    <MemoryRouter>
      <Parent />
    </MemoryRouter>,
  );
  await user.click(screen.getByRole("button", { name: "Open panel" }));
  expect(await screen.findByText("Panel open")).toBeInTheDocument();
  const settled = renders;
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(renders).toBe(settled);
  // Initial render plus one re-render for 3 rows, with headroom for React's own double renders.
  expect(renders).toBeLessThanOrEqual(3 * 4);
});

test("sort is restored from the URL", () => {
  setup("/?sort=-amount");
  expect(names()).toEqual(["alpha Hotel", "Beta Spa", "Gamma Cafe"]);
  expect(screen.getByRole("columnheader", { name: /Amount/ })).toHaveAttribute("aria-sort", "descending");
});
