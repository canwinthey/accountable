import type { Stage } from "../api/types";

/** Pipeline order. The backend sends the same list in /api/meta. */
export const STAGES: Stage[] = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];

export const stageIndex = (stage: Stage): number => STAGES.indexOf(stage);
