import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useContacts } from "../api/hooks";
import type { Contact } from "../api/types";
import { StatusChip } from "../components/Badges";
import { PageHeader, QueryGate } from "../components/Layout";
import { Table, type Column } from "../components/Table";
import { ContactFormPanel } from "../forms/ContactFormPanel";
import { DeleteContact } from "../forms/DeleteFlows";
import { STATUS_LABELS } from "../lib/format";

const columns: Column<Contact>[] = [
  { id: "name", header: "Name", sortValue: (c) => c.name, search: (c) => c.name, cell: (c) => <Link to={`/contacts/${c.id}`}>{c.name}</Link> },
  {
    id: "organization",
    header: "Organization",
    sortValue: (c) => c.organization_name,
    search: (c) => c.organization_name,
    cell: (c) => <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>,
  },
  { id: "job_title", header: "Job title", sortValue: (c) => c.job_title, search: (c) => c.job_title, cell: (c) => c.job_title },
  { id: "email", header: "Email", sortValue: (c) => c.email, search: (c) => c.email, cell: (c) => c.email },
  { id: "phone", header: "Phone", sortValue: (c) => c.phone, search: (c) => c.phone, cell: (c) => <span className="mono">{c.phone}</span> },
  { id: "status", header: "Status", sortValue: (c) => c.status, cell: (c) => <StatusChip status={c.status} /> },
];

const FILTERS = ["all", "lead", "qualified", "customer"] as const;

export default function Contacts() {
  const query = useContacts();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "all";
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  function setStatus(value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === "all") next.delete("status");
        else next.set("status", value);
        return next;
      },
      { replace: true },
    );
  }

  return (
    <>
      <PageHeader title="Contacts" subtitle="The people you talk to">
        <button className="btn primary" type="button" onClick={() => setEditing("new")}>
          Add contact
        </button>
      </PageHeader>
      <QueryGate query={query}>
        {(rows) => (
          <Table
            label="contacts"
            rows={rows}
            columns={columns}
            rowKey={(c) => c.id}
            defaultSort={{ id: "name", desc: false }}
            searchPlaceholder="Search name, organization, title, email or phone"
            emptyMessage="No contacts yet. Add one to get started."
            filter={(c) => status === "all" || c.status === status}
            toolbar={
              <div className="segmented" role="group" aria-label="Filter by status">
                {FILTERS.map((f) => (
                  <button key={f} type="button" aria-pressed={status === f} onClick={() => setStatus(f)}>
                    {f === "all" ? "All" : STATUS_LABELS[f]}
                  </button>
                ))}
              </div>
            }
            actions={(c) => (
              <>
                <button className="link-btn" type="button" onClick={() => setEditing(c)}>
                  Edit<span className="sr-only"> {c.name}</span>
                </button>
                <button className="link-btn danger" type="button" onClick={() => setDeleting(c.id)}>
                  Delete<span className="sr-only"> {c.name}</span>
                </button>
              </>
            )}
          />
        )}
      </QueryGate>
      {editing ? <ContactFormPanel contact={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} /> : null}
      {deleting !== null ? <DeleteContact id={deleting} onClose={() => setDeleting(null)} onDone={() => setDeleting(null)} /> : null}
    </>
  );
}
