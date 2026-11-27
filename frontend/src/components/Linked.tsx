import { Link } from "react-router-dom";
import type { Contact, Deal } from "../api/types";
import { formatDate } from "../lib/format";
import { LateBadge, Money, StageChip, StatusChip } from "./Badges";

/** Compact tables of linked records for detail pages. Names are links (N3). */
export function LinkedDeals({ deals, showOrganization }: { deals: Deal[]; showOrganization?: boolean }) {
  if (deals.length === 0) return <p className="empty">No deals yet.</p>;
  return (
    <table className="data" aria-label="Deals">
      <thead>
        <tr>
          <th>Deal</th>
          {showOrganization ? <th>Organization</th> : null}
          <th>Stage</th>
          <th className="num">Value</th>
          <th>Close date</th>
        </tr>
      </thead>
      <tbody>
        {deals.map((d) => (
          <tr key={d.id}>
            <td>
              <Link to={`/deals/${d.id}`}>{d.name}</Link>
            </td>
            {showOrganization ? (
              <td>
                <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
              </td>
            ) : null}
            <td>
              <StageChip stage={d.stage} />
            </td>
            <td className="num">
              <Money cents={d.value_cents} />
            </td>
            <td>
              <span className={`mono${d.is_late ? " late-text" : ""}`}>{formatDate(d.close_date)}</span>{" "}
              {d.is_late ? <LateBadge days={d.days_late} /> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function LinkedContacts({ contacts }: { contacts: Contact[] }) {
  if (contacts.length === 0) return <p className="empty">No contacts yet.</p>;
  return (
    <table className="data" aria-label="Contacts">
      <thead>
        <tr>
          <th>Name</th>
          <th>Job title</th>
          <th>Email</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {contacts.map((c) => (
          <tr key={c.id}>
            <td>
              <Link to={`/contacts/${c.id}`}>{c.name}</Link>
            </td>
            <td>{c.job_title}</td>
            <td>{c.email}</td>
            <td>
              <StatusChip status={c.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
