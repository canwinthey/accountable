import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { keys, useMoveDeal } from "./hooks";
import type { Deal, Stage } from "./types";

function deal(id: number, stage: Stage, position: number): Deal {
  const probability = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 }[stage];
  return {
    id,
    organization_id: 1,
    organization_name: "Harbour Spa",
    contact_id: 1,
    contact_name: "Maya Lindqvist",
    name: `Deal ${id}`,
    stage,
    value_cents: 100_000,
    probability,
    close_date: "2099-12-15",
    position,
    created_at: "",
    updated_at: "",
    is_open: stage !== "Won" && stage !== "Lost",
    is_late: false,
    days_late: 0,
    expected_revenue_cents: Math.round((100_000 * probability) / 100),
  };
}

const START = [deal(1, "New", 0), deal(2, "New", 1), deal(3, "Proposal", 0)];

/** A fetch call the test answers by hand, so it controls when a request finishes. */
interface Pending {
  url: string;
  body: { stage: Stage; position: number };
  respond: (deals: Deal[]) => void;
  fail: (status: number, detail: string) => void;
}

let pending: Pending[];
let client: QueryClient;

beforeEach(() => {
  pending = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit) => {
      return new Promise<Response>((resolve) => {
        pending.push({
          url,
          body: JSON.parse(String(init.body)),
          respond: (deals) => resolve(new Response(JSON.stringify({ deals }), { status: 200 })),
          fail: (status, detail) => resolve(new Response(JSON.stringify({ detail }), { status })),
        });
      });
    }),
  );
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(keys.deals, START);
});

afterEach(() => vi.unstubAllGlobals());

function setup(onError = vi.fn()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useMoveDeal(onError), { wrapper });
  return { move: result.current, onError };
}

const cached = () => client.getQueryData<Deal[]>(keys.deals)!;
const byId = (id: number) => cached().find((d) => d.id === id)!;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe("useMoveDeal", () => {
  test("the board changes before the server answers", async () => {
    const { move } = setup();
    act(() => move({ id: 1, stage: "Proposal", position: 0 }));

    expect(byId(1).stage).toBe("Proposal");
    expect(byId(1).probability).toBe(50);
    expect(byId(3).position).toBe(1);
    await flush();
    expect(pending).toHaveLength(1);
    expect(pending[0].url).toBe("/api/deals/1/move");
    expect(pending[0].body).toEqual({ stage: "Proposal", position: 0 });
  });

  test("the server's answer replaces the affected deals", async () => {
    const { move, onError } = setup();
    act(() => move({ id: 1, stage: "Proposal", position: 0 }));
    await flush();
    const fromServer = { ...deal(1, "Proposal", 0), updated_at: "from the server" };
    await act(async () => pending[0].respond([fromServer, deal(2, "New", 0), deal(3, "Proposal", 1)]));

    await waitFor(() => expect(byId(1).updated_at).toBe("from the server"));
    expect(byId(2).position).toBe(0);
    expect(onError).not.toHaveBeenCalled();
  });

  test("a failed save puts the board back and reports the message", async () => {
    const { move, onError } = setup();
    act(() => move({ id: 1, stage: "Won", position: 0 }));
    expect(byId(1).stage).toBe("Won");
    await flush();

    await act(async () => pending[0].fail(500, "Database is locked."));

    await waitFor(() => expect(onError).toHaveBeenCalledWith("Database is locked."));
    expect(cached()).toEqual(START);
  });

  test("a second drag waits for the first, so requests go out in drop order", async () => {
    const { move } = setup();
    act(() => move({ id: 1, stage: "Proposal", position: 0 }));
    act(() => move({ id: 2, stage: "Proposal", position: 1 }));
    await flush();

    // Both drops show on the board at once, but only the first request has been sent.
    expect(byId(1).stage).toBe("Proposal");
    expect(byId(2).stage).toBe("Proposal");
    expect(pending.map((p) => p.url)).toEqual(["/api/deals/1/move"]);

    await act(async () => pending[0].respond([deal(1, "Proposal", 0), deal(3, "Proposal", 1), deal(2, "New", 0)]));
    await waitFor(() => expect(pending).toHaveLength(2));
    expect(pending[1].url).toBe("/api/deals/2/move");
    expect(pending[1].body).toEqual({ stage: "Proposal", position: 1 });
  });

  test("with no deals loaded nothing is sent", async () => {
    client.removeQueries({ queryKey: keys.deals });
    const { move } = setup();
    act(() => move({ id: 1, stage: "Won", position: 0 }));
    await flush();
    expect(pending).toHaveLength(0);
  });
});
