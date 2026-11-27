import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../api/client";
import { useDeal, useUpdateDeal } from "../api/hooks";
import type { Stage } from "../api/types";
import { LateBadge, Money, StageChip } from "../components/Badges";
import { PageHeader, QueryGate } from "../components/Layout";
import { Timeline } from "../components/Timeline";
import { useToast } from "../components/Toast";
import { ActivityFormPanel } from "../forms/ActivityFormPanel";
import { DealFormPanel } from "../forms/DealFormPanel";
import { DeleteDeal } from "../forms/DeleteFlows";
import { formatDate } from "../lib/format";
import { STAGES } from "../lib/stages";

export default function DealDetail() {
  const id = Number(useParams().id);
  const query = useDeal(id);
  const update = useUpdateDeal(id);
  const navigate = useNavigate();
  const { notify } = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);

  async function changeStage(stage: Stage) {
    try {
      await update.mutateAsync({ stage });
      notify(`Moved to ${stage}.`);
    } catch (error) {
      notify(errorMessage(error), "error");
    }
  }

  return (
    <QueryGate query={query}>
      {(deal) => (
        <>
          <PageHeader
            title={deal.name}
            subtitle={
              <>
                <StageChip stage={deal.stage} /> {deal.is_late ? <LateBadge days={deal.days_late} /> : null}
              </>
            }
            crumb={<Link to="/deals">Deals</Link>}
          >
            <label className="done-check">
              <span className="muted">Stage</span>
              <select
                aria-label="Move to stage"
                value={deal.stage}
                onChange={(e) => changeStage(e.target.value as Stage)}
                disabled={update.isPending}
                className="search"
                style={{ width: "auto" }}
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" type="button" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button className="btn danger" type="button" onClick={() => setDeleting(true)}>
              Delete
            </button>
          </PageHeader>
          <div className="stack">
            <section className="panel" aria-label="Details">
              <dl className="facts">
                <div className="fact">
                  <dt>Organization</dt>
                  <dd>
                    <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
                  </dd>
                </div>
                <div className="fact">
                  <dt>Main contact</dt>
                  <dd>
                    <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link>
                  </dd>
                </div>
                <div className="fact">
                  <dt>Close date</dt>
                  <dd className={`mono${deal.is_late ? " late-text" : ""}`}>
                    {formatDate(deal.close_date)}
                    {deal.is_late ? ` (${deal.days_late} ${deal.days_late === 1 ? "day" : "days"} late)` : ""}
                  </dd>
                </div>
                <div className="fact">
                  <dt>Value</dt>
                  <dd>
                    <Money cents={deal.value_cents} />
                  </dd>
                </div>
                <div className="fact">
                  <dt>Probability</dt>
                  <dd className="mono">{deal.probability}%</dd>
                </div>
                <div className="fact">
                  <dt>Expected revenue</dt>
                  <dd>
                    <Money cents={deal.expected_revenue_cents} />
                  </dd>
                </div>
              </dl>
            </section>
            <section className="panel" aria-label="Activity">
              <div className="panel-head">
                <h2>Activity</h2>
                <button className="btn small primary" type="button" onClick={() => setLogging(true)}>
                  Log activity
                </button>
              </div>
              <Timeline activities={deal.activities} />
            </section>
          </div>
          {editing ? <DealFormPanel deal={deal} onClose={() => setEditing(false)} /> : null}
          {logging ? <ActivityFormPanel dealId={deal.id} onClose={() => setLogging(false)} /> : null}
          {deleting ? (
            <DeleteDeal id={deal.id} onClose={() => setDeleting(false)} onDone={() => navigate("/deals", { replace: true })} />
          ) : null}
        </>
      )}
    </QueryGate>
  );
}
