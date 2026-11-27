import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useOrganization } from "../api/hooks";
import { PageHeader, QueryGate } from "../components/Layout";
import { LinkedContacts, LinkedDeals } from "../components/Linked";
import { DeleteOrganization } from "../forms/DeleteFlows";
import { ContactFormPanel } from "../forms/ContactFormPanel";
import { DealFormPanel } from "../forms/DealFormPanel";
import { OrganizationFormPanel } from "../forms/OrganizationFormPanel";

export default function OrganizationDetail() {
  const id = Number(useParams().id);
  const query = useOrganization(id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingContact, setAddingContact] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);

  return (
    <QueryGate query={query}>
      {(org) => (
        <>
          <PageHeader
            title={org.name}
            subtitle={org.industry || undefined}
            crumb={<Link to="/organizations">Organizations</Link>}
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
                  <dt>Website</dt>
                  <dd>{org.website || "Not set"}</dd>
                </div>
                <div className="fact">
                  <dt>Industry</dt>
                  <dd>{org.industry || "Not set"}</dd>
                </div>
                <div className="fact wide">
                  <dt>Notes</dt>
                  <dd>{org.notes || "No notes"}</dd>
                </div>
              </dl>
            </section>
            <section className="panel" aria-label="Contacts">
              <div className="panel-head">
                <h2>Contacts</h2>
                <button className="btn small" type="button" onClick={() => setAddingContact(true)}>
                  Add contact
                </button>
              </div>
              <LinkedContacts contacts={org.contacts} />
            </section>
            <section className="panel" aria-label="Deals">
              <div className="panel-head">
                <h2>Deals</h2>
                <button className="btn small" type="button" onClick={() => setAddingDeal(true)}>
                  Add deal
                </button>
              </div>
              <LinkedDeals deals={org.deals} />
            </section>
          </div>
          {editing ? <OrganizationFormPanel organization={org} onClose={() => setEditing(false)} /> : null}
          {addingContact ? <ContactFormPanel organizationId={org.id} onClose={() => setAddingContact(false)} /> : null}
          {addingDeal ? <DealFormPanel defaults={{ organizationId: org.id }} onClose={() => setAddingDeal(false)} /> : null}
          {deleting ? (
            <DeleteOrganization
              id={org.id}
              onClose={() => setDeleting(false)}
              onDone={() => navigate("/organizations", { replace: true })}
            />
          ) : null}
        </>
      )}
    </QueryGate>
  );
}
