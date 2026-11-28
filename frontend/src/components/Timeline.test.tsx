import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { Activity } from "../api/types";
import { Timeline } from "./Timeline";
import { ToastProvider } from "./Toast";

function activity(id: number, extra: Partial<Activity> = {}): Activity {
  return {
    id,
    contact_id: 1,
    deal_id: null,
    contact_name: "Maya Lindqvist",
    deal_name: null,
    type: "note",
    description: `Activity ${id}`,
    occurred_at: "2026-11-20T10:00:00Z",
    follow_up_date: null,
    done: false,
    is_overdue: false,
    days_overdue: 0,
    created_at: "2026-11-20T10:00:00Z",
    ...extra,
  };
}

function renderTimeline(items: Activity[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ToastProvider>
          <Timeline activities={items} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe("Timeline", () => {
  test("says clearly when there is nothing yet", () => {
    renderTimeline([]);
    expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
  });

  test("shows newest first", () => {
    renderTimeline([
      activity(1, { description: "Older", occurred_at: "2026-11-01T10:00:00Z" }),
      activity(2, { description: "Newest", occurred_at: "2026-11-20T10:00:00Z" }),
      activity(3, { description: "Middle", occurred_at: "2026-11-10T10:00:00Z" }),
    ]);
    const items = within(screen.getByRole("list", { name: "Timeline" })).getAllByRole("listitem");
    expect(items.map((li) => li.querySelector(".tl-desc")?.textContent)).toEqual(["Newest", "Middle", "Older"]);
  });

  test("stage changes can be deleted but not edited", () => {
    renderTimeline([activity(1, { type: "stage_change", description: "Moved from New to Qualified" })]);
    expect(screen.queryByRole("button", { name: /Edit/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Delete/ })).toBeInTheDocument();
  });

  test("only activities with a follow-up date have a Done checkbox, and overdue ones say how late", () => {
    renderTimeline([
      activity(1, { description: "No follow-up" }),
      activity(2, { description: "Chase", follow_up_date: "2026-11-20", is_overdue: true, days_overdue: 7 }),
    ]);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.getByText(/7 days overdue/)).toBeInTheDocument();
  });

  test("ticking Done sends the change, and it can be unticked", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      return new Response(JSON.stringify(activity(2, { follow_up_date: "2026-12-01", done: body.done })), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderTimeline([activity(2, { follow_up_date: "2026-12-01", done: true })]);

    await userEvent.click(screen.getByRole("checkbox", { name: "Done" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/activities/2");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ done: false });
    vi.unstubAllGlobals();
  });
});
