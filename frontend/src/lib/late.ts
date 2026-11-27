import { differenceInCalendarDays, parseISO } from "date-fns";
import type { Stage } from "../api/types";
import { todayIso } from "./format";

export const OPEN_STAGES: Stage[] = ["New", "Qualified", "Proposal", "Negotiation"];

export function isOpenStage(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

/** Late: still open and the close date is before today (local date). Mirrors the backend rule. */
export function isLate(stage: Stage, closeDate: string, today: string = todayIso()): boolean {
  return isOpenStage(stage) && closeDate < today;
}

export function daysLate(stage: Stage, closeDate: string, today: string = todayIso()): number {
  return isLate(stage, closeDate, today) ? differenceInCalendarDays(parseISO(today), parseISO(closeDate)) : 0;
}
