import type { Activity } from "../api/types";

/** Newest first by the time the activity happened. Ties go to the one created last. */
export function sortTimeline(activities: Activity[]): Activity[] {
  return [...activities].sort((a, b) => {
    if (a.occurred_at !== b.occurred_at) return a.occurred_at < b.occurred_at ? 1 : -1;
    return b.id - a.id;
  });
}
