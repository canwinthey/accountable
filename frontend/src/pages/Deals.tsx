import { useState } from "react";
import { Link } from "react-router-dom";
import { useDeals } from "../api/hooks";
import type { Deal } from "../api/types";
import { LateBadge, Money, StageChip } from "../components/Badges";
import { PageHeader, QueryGate } from "../components/Layout";
import { Table, type Column } from "../components/Table";
import { DeleteDeal } from "../forms/DeleteFlows";
import { DealFormPanel } from "../forms/DealFormPanel";
import { formatDate } from "../lib/format";
import { stageIndex } from "../lib/stages";

const columns: Column<Deal>[] = [
  { id: "name", header: "Deal", sortValue: (d) => d.name, search: (d) => d.name, cell: (d) => <Link to={`/deals/${d.id}`}>{d.name}</Link> },
  {
    id: "organization",
    header: "Organization",
    sortValue: (d) => d.organization_name,
    search: (d) => d.organization_name,
    cell: (d) => <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>,
  },
  {
    id: "contact",
    header: "Contact",
    sortValue: (d) => d.contact_name,
    search: (d) => d.contact_name,
    cell: (d) => <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>,
  },
  { id: "stage", header: "Stage", sortValue: (d) => stageIndex(d.stage), search: (d) => d.stage, cell: (d) => <StageChip stage={d.stage} /> },
  { id: "value", header: "Value", numeric: true, sortValue: (d) => d.value_cents, cell: (d) => <Money cents={d.value_cents} /> },
  { id: "probability", header: "Probability", numeric: true, sortValue: (d) => d.probability, cell: (d) => <span className="mono">{d.probability}%</span> },
  { id: "expected", header: "Expected revenue", numeric: true, sortValue: (d) => d.expected_revenue_cents, cell: (d) => <Money cents={d.expected_revenue_cents} /> },
  {
    id: "close_date",
    header: "Close date",
    sortValue: (d) => d.close_date,
    cell: (d) => (
      <>
        <span className={`mono${d.is_late ? " late-text" : ""}`}>{formatDate(d.close_date)}</span>{" "}
        {d.is_late ? <LateBadge days={d.days_late} /> : null}
      </>
    ),
  },
];

export default function Deals() {
  const query = useDeals();
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  return (
    <>
      <PageHeader title="Deals" subtitle="Every deal, open and closed">
        <button className="btn primary" type="button" onClick={() => setEditing("new")}>
          Add deal
        </button>
      </PageHeader>
      <QueryGate query={query}>
        {(rows) => (
          <Table
            label="deals"
            rows={rows}
            columns={columns}
            rowKey={(d) => d.id}
            defaultSort={{ id: "close_date", desc: false }}
            searchPlaceholder="Search deal, organization, contact or stage"
            emptyMessage="No deals yet. Add one to get started."
            actions={(d) => (
              <>
                <button className="link-btn" type="button" onClick={() => setEditing(d)}>
                  Edit<span className="sr-only"> {d.name}</span>
                </button>
                <button className="link-btn danger" type="button" onClick={() => setDeleting(d.id)}>
                  Delete<span className="sr-only"> {d.name}</span>
                </button>
              </>
            )}
          />
        )}
      </QueryGate>
      {editing ? <DealFormPanel deal={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} /> : null}
      {deleting !== null ? <DeleteDeal id={deleting} onClose={() => setDeleting(null)} onDone={() => setDeleting(null)} /> : null}
    </>
  );
}
