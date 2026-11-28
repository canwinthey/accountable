import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Activity, Dashboard as DashboardData } from "../api/types";
import { ToastProvider } from "../components/Toast";
import Dashboard from "./Dashboard";

function followUp(id: number, extra: Partial<Activity> = {}): Activity {
  return {
    id,
    contact_id: 1,
    deal_id: null,
    contact_name: "Maya Lindqvist",
    deal_name: null,
    type: "call",
    description: `Follow-up ${id}`,
    occurred_at: "2026-11-20T10:00:00",
    follow_up_date: "2026-12-05",
    done: false,
    is_overdue: false,
    days_overdue: 0,
    created_at: "",
    ...extra,
  };
}

function data(extra: Partial<DashboardData> = {}): DashboardData {
  return {
    today: "2026-11-27",
    summary: {
      open_value_cents: 32_900_000,
      open_deals: 30,
      expected_cents: 15_340_500,
      won_value_cents: 14_320_000,
      won_deals: 13,
      late_deals: 4,
    },
    months: ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].map((month, i) => ({
      month,
      revenue_cents: (i + 1) * 100_000,
      deals: i,
    })),
    funnel: [
      { stage: "New", deals: 43, value_cents: 47_220_000 },
      { stage: "Qualified", deals: 36, value_cents: 43_090_000 },
      { stage: "Proposal", deals: 28, value_cents: 35_410_000 },
      { stage: "Negotiation", deals: 20, value_cents: 24_170_000 },
      { stage: "Won", deals: 13, value_cents: 14_320_000 },
    ],
    expected_by_month: [
      { key: "late", label: "Late", expected_cents: 1_420_000, deals: 4, late: true },
      { key: "2026-11", label: "Nov", expected_cents: 3_180_000, deals: 6, late: false },
    ],
    expected_beyond_deals: 2,
    follow_ups: [
      followUp(1, { description: "Send revised quote", follow_up_date: "2026-11-21", is_overdue: true, days_overdue: 6 }),
      followUp(2, { description: "Call back", follow_up_date: "2026-11-26", is_overdue: true, days_overdue: 1 }),
      followUp(3, { description: "Check contract terms" }),
    ],
    recent: [
      followUp(10, { type: "stage_change", contact_id: null, deal_id: 5, deal_name: "Spa chain rollout", description: "Moved from Proposal to Negotiation", occurred_at: "2026-11-27T09:12:00" }),
      followUp(11, { type: "call", description: "Call about options", occurred_at: "2026-11-24T10:00:00" }),
    ],
    ...extra,
  };
}

let fetchMock: ReturnType<typeof vi.fn>;

function mockApi(payload: DashboardData) {
  fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") return new Response(JSON.stringify({}), { status: 200 });
    return new Response(JSON.stringify(payload), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
}

function renderDashboard() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ToastProvider>
          <Dashboard />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // Recharts measures its container; jsdom has no layout, so give it something to observe.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("Dashboard", () => {
  test("shows today's date and the five summary tiles with money in USD", async () => {
    mockApi(data());
    renderDashboard();
    expect(await screen.findByText("Friday 27 November 2026")).toBeInTheDocument();

    const tiles = within(screen.getByRole("region", { name: "Summary" }));
    expect(tiles.getByText("$329,000 USD")).toBeInTheDocument();
    expect(tiles.getByText("30 open deals")).toBeInTheDocument();
    expect(tiles.getByText("$153,405 USD")).toBeInTheDocument();
    expect(tiles.getByText("$143,200 USD")).toBeInTheDocument();
    expect(tiles.getByText("Jun to Nov")).toBeInTheDocument();
    expect(tiles.getByText("13")).toBeInTheDocument();
    expect(tiles.getByText("Past their close date").closest(".tile")).toHaveClass("late");
    expect(tiles.getByText("4")).toBeInTheDocument();
  });

  test("the funnel lists each stage with its deal count and value", async () => {
    mockApi(data());
    renderDashboard();
    const funnel = within(await screen.findByRole("region", { name: "Pipeline funnel" }));
    const steps = funnel.getAllByRole("listitem");
    expect(steps).toHaveLength(5);
    expect(steps[0]).toHaveTextContent("New");
    expect(steps[0]).toHaveTextContent("43 deals");
    expect(steps[0]).toHaveTextContent("$472,200 USD");
    expect(steps[4]).toHaveTextContent("Won");
    expect(steps[4]).toHaveTextContent("13 deals");
    // Bars are as wide as their value, so New is the widest.
    expect((steps[0].querySelector(".funnel-bar") as HTMLElement).style.width).toBe("100%");
  });

  test("each chart has its caption and a text version of its figures", async () => {
    mockApi(data());
    renderDashboard();
    await screen.findByRole("region", { name: "Revenue won by month" });
    expect(screen.getByText(/Won deals by close date, last 6 months. Axis in USD./)).toBeInTheDocument();
    const table = within(screen.getByRole("region", { name: "Revenue won by month" })).getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(6);
    expect(within(table).getByText("$1,000 USD")).toBeInTheDocument();
    // The expected revenue caption says what is left out.
    expect(screen.getByText(/Deals closing after Nov are not shown \(2 deals\)\./)).toBeInTheDocument();
  });

  test("follow-ups: overdue rows say how late, upcoming rows show the date", async () => {
    mockApi(data());
    renderDashboard();
    const panel = within(await screen.findByRole("region", { name: "Follow-ups" }));
    const rows = panel.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("Send revised quote");
    expect(rows[0]).toHaveTextContent("6 days overdue");
    expect(rows[1]).toHaveTextContent("1 day overdue");
    expect(rows[2]).toHaveTextContent("Dec 5");
    expect(rows[2]).not.toHaveTextContent("overdue");
    expect(within(rows[0]).getByRole("link", { name: "Maya Lindqvist" })).toHaveAttribute("href", "/contacts/1");
  });

  test("ticking a follow-up removes it at once and saves it as done", async () => {
    mockApi(data());
    const user = userEvent.setup();
    renderDashboard();
    const panel = within(await screen.findByRole("region", { name: "Follow-ups" }));

    await user.click(panel.getByRole("checkbox", { name: "Done: Call back" }));

    expect(panel.queryByText("Call back")).not.toBeInTheDocument();
    expect(panel.getAllByRole("listitem")).toHaveLength(2);
    await waitFor(() => {
      const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
      expect(patch?.[0]).toBe("/api/activities/2");
      expect(JSON.parse(String(patch?.[1].body))).toEqual({ done: true });
    });
  });

  test("only 8 follow-ups show until Show all is clicked", async () => {
    const many = Array.from({ length: 11 }, (_, i) => followUp(i + 1, { description: `Item ${i + 1}` }));
    mockApi(data({ follow_ups: many }));
    const user = userEvent.setup();
    renderDashboard();
    const panel = within(await screen.findByRole("region", { name: "Follow-ups" }));
    expect(panel.getAllByRole("listitem")).toHaveLength(8);

    await user.click(panel.getByRole("button", { name: "Show all 11" }));

    expect(panel.getAllByRole("listitem")).toHaveLength(11);
    expect(panel.queryByRole("button", { name: /Show all/ })).not.toBeInTheDocument();
  });

  test("recent activity shows the type tag, the linked record, and Today with the time for today", async () => {
    mockApi(data());
    renderDashboard();
    const panel = within(await screen.findByRole("region", { name: "Recent activity" }));
    const rows = panel.getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Stage");
    expect(rows[0]).toHaveTextContent("Moved from Proposal to Negotiation");
    expect(within(rows[0]).getByRole("link", { name: "Spa chain rollout" })).toHaveAttribute("href", "/deals/5");
    expect(rows[0]).toHaveTextContent("Today, 09:12");
    expect(rows[1]).toHaveTextContent("Call");
    expect(rows[1]).toHaveTextContent("Nov 24");
  });

  test("empty follow-ups and activity say so", async () => {
    mockApi(data({ follow_ups: [], recent: [] }));
    renderDashboard();
    expect(await screen.findByText("Nothing to follow up.")).toBeInTheDocument();
    expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
  });

  test("a server problem shows a message and a way to try again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ detail: "Boom." }), { status: 500 })));
    renderDashboard();
    expect(await screen.findByRole("alert")).toHaveTextContent("Boom.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
