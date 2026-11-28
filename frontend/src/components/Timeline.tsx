import { useState } from "react";
import { Link } from "react-router-dom";
import { errorMessage } from "../api/client";
import { useUpdateActivity } from "../api/hooks";
import type { Activity } from "../api/types";
import { DeleteActivity } from "../forms/DeleteFlows";
import { ActivityFormPanel } from "../forms/ActivityFormPanel";
import { ACTIVITY_LABELS, formatDate, formatDateTime } from "../lib/format";
import { sortTimeline } from "../lib/timeline";
import { useToast } from "./Toast";

interface Props {
  activities: Activity[];
  /** Show which record each entry belongs to (dashboard-style lists). */
  showOwner?: boolean;
}

export function Timeline({ activities, showOwner }: Props) {
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const update = useUpdateActivity();
  const { notify } = useToast();
  // The ticked state shows at once and is dropped when the save has finished.
  const [pendingDone, setPendingDone] = useState<Record<number, boolean>>({});

  if (activities.length === 0) {
    return (
      <p className="empty">
        <span className="serif">Nothing logged yet.</span>
        Use Log activity to add a note, call or email.
      </p>
    );
  }

  async function toggleDone(a: Activity) {
    const next = !(pendingDone[a.id] ?? a.done);
    setPendingDone((p) => ({ ...p, [a.id]: next }));
    try {
      await update.mutateAsync({ id: a.id, body: { done: next } });
    } catch (error) {
      notify(errorMessage(error), "error");
    } finally {
      setPendingDone((p) => {
        const { [a.id]: _gone, ...rest } = p;
        return rest;
      });
    }
  }

  return (
    <>
      <ul className="timeline" aria-label="Timeline">
        {sortTimeline(activities).map((a) => (
          <li key={a.id} className="tl-item">
            <span className={`tag tag-${a.type}`}>{ACTIVITY_LABELS[a.type]}</span>
            <div className="tl-main">
              <div className="tl-desc">{a.description}</div>
              <div className="tl-meta">
                <span className="mono">{formatDateTime(a.occurred_at)}</span>
                {showOwner ? <Owner activity={a} /> : null}
                {a.follow_up_date ? (
                  <>
                    <span className={a.is_overdue ? "late-text" : undefined}>
                      Follow up <span className="mono">{formatDate(a.follow_up_date)}</span>
                      {a.is_overdue ? ` (${a.days_overdue} ${a.days_overdue === 1 ? "day" : "days"} overdue)` : ""}
                    </span>
                    <label className="done-check">
                      <input type="checkbox" checked={pendingDone[a.id] ?? a.done} onChange={() => toggleDone(a)} />
                      Done
                    </label>
                  </>
                ) : null}
              </div>
            </div>
            <div className="tl-actions">
              {a.type !== "stage_change" ? (
                <button className="link-btn" type="button" onClick={() => setEditing(a)}>
                  Edit<span className="sr-only"> activity</span>
                </button>
              ) : null}
              <button className="link-btn danger" type="button" onClick={() => setDeleting(a)}>
                Delete<span className="sr-only"> activity</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
      {editing ? <ActivityFormPanel activity={editing} onClose={() => setEditing(null)} /> : null}
      {deleting ? (
        <DeleteActivity
          id={deleting.id}
          description={deleting.description}
          onClose={() => setDeleting(null)}
          onDone={() => setDeleting(null)}
        />
      ) : null}
    </>
  );
}

function Owner({ activity }: { activity: Activity }) {
  if (activity.deal_id) return <Link to={`/deals/${activity.deal_id}`}>{activity.deal_name}</Link>;
  if (activity.contact_id) return <Link to={`/contacts/${activity.contact_id}`}>{activity.contact_name}</Link>;
  return null;
}
