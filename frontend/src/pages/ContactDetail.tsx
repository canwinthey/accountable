import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useContact } from "../api/hooks";
import { StatusChip } from "../components/Badges";
import { PageHeader, QueryGate } from "../components/Layout";
import { LinkedDeals } from "../components/Linked";
import { Timeline } from "../components/Timeline";
import { ActivityFormPanel } from "../forms/ActivityFormPanel";
import { ContactFormPanel } from "../forms/ContactFormPanel";
import { DealFormPanel } from "../forms/DealFormPanel";
import { DeleteContact } from "../forms/DeleteFlows";

export default function ContactDetail() {
  const id = Number(useParams().id);
  const query = useContact(id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);

  return (
    <QueryGate query={query}>
      {(contact) => (
        <>
          <PageHeader
            title={contact.name}
            subtitle={contact.job_title || undefined}
            crumb={<Link to="/contacts">Contacts</Link>}
          >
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
                    <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
                  </dd>
                </div>
                <div className="fact">
                  <dt>Status</dt>
                  <dd>
                    <StatusChip status={contact.status} />
                  </dd>
                </div>
                <div className="fact">
                  <dt>Job title</dt>
                  <dd>{contact.job_title || "Not set"}</dd>
                </div>
                <div className="fact">
                  <dt>Email</dt>
                  <dd>{contact.email || "Not set"}</dd>
                </div>
                <div className="fact">
                  <dt>Phone</dt>
                  <dd className="mono">{contact.phone || "Not set"}</dd>
                </div>
              </dl>
            </section>
            <section className="panel" aria-label="Deals">
              <div className="panel-head">
                <h2>Deals</h2>
                <button className="btn small" type="button" onClick={() => setAddingDeal(true)}>
                  Add deal
                </button>
              </div>
              <LinkedDeals deals={contact.deals} />
            </section>
            <section className="panel" aria-label="Activity">
              <div className="panel-head">
                <h2>Activity</h2>
                <button className="btn small primary" type="button" onClick={() => setLogging(true)}>
                  Log activity
                </button>
              </div>
              <Timeline activities={contact.activities} />
            </section>
          </div>
          {editing ? <ContactFormPanel contact={contact} onClose={() => setEditing(false)} /> : null}
          {logging ? <ActivityFormPanel contactId={contact.id} onClose={() => setLogging(false)} /> : null}
          {addingDeal ? (
            <DealFormPanel
              defaults={{ organizationId: contact.organization_id, contactId: contact.id }}
              onClose={() => setAddingDeal(false)}
            />
          ) : null}
          {deleting ? (
            <DeleteContact id={contact.id} onClose={() => setDeleting(false)} onDone={() => navigate("/contacts", { replace: true })} />
          ) : null}
        </>
      )}
    </QueryGate>
  );
}
