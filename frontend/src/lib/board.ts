import type { Deal, Stage } from "../api/types";
import { todayIso } from "./format";
import { daysLate, isLate, isOpenStage } from "./late";
import { STAGES } from "./stages";

/** Same defaults as the backend (`/api/meta`): moving a deal to a stage resets its probability to this. */
export const STAGE_DEFAULT_PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};

export type Columns = Record<Stage, Deal[]>;

/** Deals grouped by stage, each column top to bottom. */
export function groupByStage(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGES.map((s) => [s, [] as Deal[]])) as Columns;
  for (const deal of deals) columns[deal.stage].push(deal);
  for (const stage of STAGES) columns[stage].sort((a, b) => a.position - b.position || a.id - b.id);
  return columns;
}

export interface Totals {
  count: number;
  value_cents: number;
  expected_cents: number;
}

export function totalsOf(deals: Deal[]): Totals {
  return {
    count: deals.length,
    value_cents: deals.reduce((sum, d) => sum + d.value_cents, 0),
    expected_cents: deals.reduce((sum, d) => sum + d.expected_revenue_cents, 0),
  };
}

export interface BoardSummary {
  open: Totals;
  averageCents: number;
  lateDeals: number;
  openValueByStage: { stage: Stage; value_cents: number }[];
}

/** Figures for the strip above the board. Open means New to Negotiation (P2). */
export function boardSummary(deals: Deal[]): BoardSummary {
  const open = deals.filter((d) => isOpenStage(d.stage));
  const totals = totalsOf(open);
  return {
    open: totals,
    averageCents: totals.count === 0 ? 0 : Math.round(totals.value_cents / totals.count),
    lateDeals: open.filter((d) => d.is_late).length,
    openValueByStage: STAGES.filter(isOpenStage).map((stage) => ({
      stage,
      value_cents: open.filter((d) => d.stage === stage).reduce((sum, d) => sum + d.value_cents, 0),
    })),
  };
}

/**
 * The board after a drop, worked out in the browser before the server answers (P5).
 * Mirrors `POST /deals/{id}/move`: a stage change resets the probability to the new stage's default,
 * Won and Lost set the close date to today, and both columns are re-numbered from 0.
 */
export function applyMove(deals: Deal[], dealId: number, stage: Stage, position: number, today: string = todayIso()): Deal[] {
  const moving = deals.find((d) => d.id === dealId);
  if (!moving) return deals;

  const changedStage = moving.stage !== stage;
  const closeDate = changedStage && !isOpenStage(stage) ? today : moving.close_date;
  const probability = changedStage ? STAGE_DEFAULT_PROBABILITY[stage] : moving.probability;
  const moved: Deal = {
    ...moving,
    stage,
    probability,
    close_date: closeDate,
    is_late: isLate(stage, closeDate, today),
    days_late: daysLate(stage, closeDate, today),
    expected_revenue_cents: Math.round((moving.value_cents * probability) / 100),
  };

  const columns = groupByStage(deals.filter((d) => d.id !== dealId));
  const target = columns[stage];
  target.splice(Math.min(position, target.length), 0, moved);

  const touched = new Set<Stage>([moving.stage, stage]);
  const renumbered = new Map<number, Deal>();
  for (const s of touched) columns[s].forEach((d, index) => renumbered.set(d.id, { ...d, position: index }));
  return deals.map((d) => renumbered.get(d.id) ?? d);
}
