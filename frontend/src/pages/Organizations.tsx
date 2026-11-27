import { useState } from "react";
import { Link } from "react-router-dom";
import { useOrganizations } from "../api/hooks";
import type { OrganizationRow } from "../api/types";
import { Money } from "../components/Badges";
import { PageHeader, QueryGate } from "../components/Layout";
import { Table, type Column } from "../components/Table";
import { DeleteOrganization } from "../forms/DeleteFlows";
import { OrganizationFormPanel } from "../forms/OrganizationFormPanel";

const columns: Column<OrganizationRow>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (o) => o.name,
    search: (o) => o.name,
    cell: (o) => <Link to={`/organizations/${o.id}`}>{o.name}</Link>,
  },
  { id: "industry", header: "Industry", sortValue: (o) => o.industry, search: (o) => o.industry, cell: (o) => o.industry },
  {
    id: "website",
    header: "Website",
    sortValue: (o) => o.website,
    search: (o) => o.website,
    cell: (o) => o.website,
  },
  { id: "contacts", header: "Contacts", numeric: true, sortValue: (o) => o.contact_count, cell: (o) => <span className="mono">{o.contact_count}</span> },
  { id: "open_deals", header: "Open deals", numeric: true, sortValue: (o) => o.open_deal_count, cell: (o) => <span className="mono">{o.open_deal_count}</span> },
  { id: "open_value", header: "Open deal value", numeric: true, sortValue: (o) => o.open_value_cents, cell: (o) => <Money cents={o.open_value_cents} /> },
];

export default function Organizations() {
  const query = useOrganizations();
  const [editing, setEditing] = useState<OrganizationRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  return (
    <>
      <PageHeader title="Organizations" subtitle="The companies you sell to">
        <button className="btn primary" type="button" onClick={() => setEditing("new")}>
          Add organization
        </button>
      </PageHeader>
      <QueryGate query={query}>
        {(rows) => (
          <Table
            label="organizations"
            rows={rows}
            columns={columns}
            rowKey={(o) => o.id}
            defaultSort={{ id: "name", desc: false }}
            searchPlaceholder="Search name, industry or website"
            emptyMessage="No organizations yet. Add one to get started."
            actions={(o) => (
              <>
                <button className="link-btn" type="button" onClick={() => setEditing(o)}>
                  Edit<span className="sr-only"> {o.name}</span>
                </button>
                <button className="link-btn danger" type="button" onClick={() => setDeleting(o.id)}>
                  Delete<span className="sr-only"> {o.name}</span>
                </button>
              </>
            )}
          />
        )}
      </QueryGate>
      {editing ? (
        <OrganizationFormPanel organization={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      ) : null}
      {deleting !== null ? (
        <DeleteOrganization id={deleting} onClose={() => setDeleting(null)} onDone={() => setDeleting(null)} />
      ) : null}
    </>
  );
}
