import { describe, expect, test } from "vitest";
import type { Deal, Stage } from "../api/types";
import { applyMove, boardSummary, groupByStage, totalsOf } from "./board";

const TODAY = "2026-11-27";

function deal(id: number, stage: Stage, position: number, extra: Partial<Deal> = {}): Deal {
  const probability = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 }[stage];
  const value_cents = extra.value_cents ?? 100_000;
  return {
    id,
    organization_id: 1,
    organization_name: "Harbour Spa",
    contact_id: 1,
    contact_name: "Maya Lindqvist",
    name: `Deal ${id}`,
    stage,
    value_cents,
    probability,
    close_date: "2026-12-15",
    position,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
    is_open: !["Won", "Lost"].includes(stage),
    is_late: false,
    days_late: 0,
    expected_revenue_cents: Math.round((value_cents * probability) / 100),
    ...extra,
  };
}

const deals = [
  deal(1, "New", 0, { value_cents: 100_000 }),
  deal(2, "New", 1, { value_cents: 200_000 }),
  deal(3, "New", 2, { value_cents: 300_000 }),
  deal(4, "Proposal", 0, { value_cents: 400_000, close_date: "2026-11-01", is_late: true, days_late: 26 }),
  deal(5, "Won", 0, { value_cents: 500_000 }),
];

const ids = (list: Deal[]) => list.map((d) => d.id);

describe("board totals", () => {
  test("columns are ordered by position", () => {
    const shuffled = [deals[2], deals[0], deals[1]];
    expect(ids(groupByStage(shuffled).New)).toEqual([1, 2, 3]);
  });

  test("column totals", () => {
    expect(totalsOf(groupByStage(deals).New)).toEqual({ count: 3, value_cents: 600_000, expected_cents: 60_000 });
  });

  test("the summary counts only open deals (New to Negotiation)", () => {
    const summary = boardSummary(deals);
    expect(summary.open.count).toBe(4);
    expect(summary.open.value_cents).toBe(1_000_000);
    expect(summary.open.expected_cents).toBe(60_000 + 200_000);
    expect(summary.averageCents).toBe(250_000);
    expect(summary.lateDeals).toBe(1);
  });

  test("an empty board has an average of zero", () => {
    expect(boardSummary([]).averageCents).toBe(0);
  });
});

describe("optimistic move", () => {
  test("to another column: stage, probability and totals change at once", () => {
    const moved = applyMove(deals, 1, "Proposal", 1, TODAY);
    const columns = groupByStage(moved);
    expect(ids(columns.New)).toEqual([2, 3]);
    expect(ids(columns.Proposal)).toEqual([4, 1]);
    const card = moved.find((d) => d.id === 1)!;
    expect(card.stage).toBe("Proposal");
    expect(card.probability).toBe(50);
    expect(card.expected_revenue_cents).toBe(50_000);
    expect(totalsOf(columns.New).value_cents).toBe(500_000);
    expect(totalsOf(columns.Proposal).value_cents).toBe(500_000);
  });

  test("both columns are re-numbered from 0", () => {
    const moved = applyMove(deals, 1, "Proposal", 0, TODAY);
    const columns = groupByStage(moved);
    expect(columns.New.map((d) => d.position)).toEqual([0, 1]);
    expect(columns.Proposal.map((d) => d.position)).toEqual([0, 1]);
    expect(ids(columns.Proposal)).toEqual([1, 4]);
  });

  test("within a column: only the order changes", () => {
    const moved = applyMove(deals, 1, "New", 2, TODAY);
    expect(ids(groupByStage(moved).New)).toEqual([2, 3, 1]);
    const card = moved.find((d) => d.id === 1)!;
    expect(card.probability).toBe(10);
    expect(card.close_date).toBe("2026-12-15");
  });

  test("a hand-set probability is kept within a column but reset on a stage change", () => {
    const handSet = deals.map((d) => (d.id === 1 ? { ...d, probability: 40 } : d));
    expect(applyMove(handSet, 1, "New", 1, TODAY).find((d) => d.id === 1)!.probability).toBe(40);
    expect(applyMove(handSet, 1, "Qualified", 0, TODAY).find((d) => d.id === 1)!.probability).toBe(25);
  });

  test("moving to Won sets the close date to today and the deal stops being late", () => {
    const moved = applyMove(deals, 4, "Won", 0, TODAY).find((d) => d.id === 4)!;
    expect(moved.close_date).toBe(TODAY);
    expect(moved.probability).toBe(100);
    expect(moved.is_late).toBe(false);
    expect(moved.expected_revenue_cents).toBe(400_000);
  });

  test("moving out of Won leaves the close date alone", () => {
    const moved = applyMove(deals, 5, "Negotiation", 0, TODAY).find((d) => d.id === 5)!;
    expect(moved.close_date).toBe("2026-12-15");
    expect(moved.probability).toBe(75);
  });

  test("a position past the end drops the card at the bottom", () => {
    expect(ids(groupByStage(applyMove(deals, 5, "New", 99, TODAY)).New)).toEqual([1, 2, 3, 5]);
  });

  test("the input is not changed, so a failed save can restore it", () => {
    const snapshot = JSON.stringify(deals);
    applyMove(deals, 1, "Lost", 0, TODAY);
    expect(JSON.stringify(deals)).toBe(snapshot);
  });

  test("an unknown deal leaves the board as it was", () => {
    expect(applyMove(deals, 999, "Won", 0, TODAY)).toBe(deals);
  });
});
