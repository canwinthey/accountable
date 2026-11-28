import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "../components/Toast";
import { ContactFormPanel } from "./ContactFormPanel";
import { DealFormPanel } from "./DealFormPanel";
import { DeleteContact } from "./DeleteFlows";
import { OrganizationFormPanel } from "./OrganizationFormPanel";

const ORGS = [
  { id: 1, name: "Harbour Spa", website: "", industry: "", notes: "", created_at: "", contact_count: 1, open_deal_count: 0, open_value_cents: 0 },
  { id: 3, name: "Meadow Grocers", website: "", industry: "", notes: "", created_at: "", contact_count: 2, open_deal_count: 0, open_value_cents: 0 },
];
const CONTACTS = [
  { id: 10, organization_id: 1, organization_name: "Harbour Spa", name: "Maya Lindqvist", email: "", phone: "", job_title: "", status: "lead", created_at: "" },
  { id: 11, organization_id: 3, organization_name: "Meadow Grocers", name: "Hana Sato", email: "", phone: "", job_title: "", status: "lead", created_at: "" },
  { id: 12, organization_id: 3, organization_name: "Meadow Grocers", name: "Liam Doyle", email: "", phone: "", job_title: "", status: "lead", created_at: "" },
];
const META = {
  stages: ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"].map((name) => ({ name, default_probability: 0, open: true })),
  contact_statuses: ["lead", "qualified", "customer"],
  activity_types: [],
  user_activity_types: [],
};

const posted: { path: string; body: Record<string, unknown> }[] = [];
const calls: string[] = [];
const deleted = new Set<string>();

/** The API answers after a delay, so forms mount before their option lists arrive (as in the browser). */
function mockApi() {
  posted.length = 0;
  calls.length = 0;
  deleted.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      await new Promise((r) => setTimeout(r, 30));
      const path = url.replace(/^\/api/, "");
      calls.push(`${init?.method ?? "GET"} ${path}`);
      if (init?.method === "DELETE") {
        deleted.add(path);
        return { ok: true, status: 204, json: async () => null };
      }
      if (deleted.has(path)) return { ok: false, status: 404, json: async () => ({ detail: "Contact not found." }) };
      if (path === "/contacts/31") {
        return { ok: true, status: 200, json: async () => ({ ...CONTACTS[0], id: 31, name: "Aisha Khan", deals: [], activities: [] }) };
      }
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        posted.push({ path, body });
        return { ok: true, status: 201, json: async () => ({ id: 99, ...body }) };
      }
      const data = path === "/organizations" ? ORGS : path === "/contacts" ? CONTACTS : path === "/meta" ? META : null;
      return { ok: data !== null, status: data ? 200 : 404, json: async () => data ?? { detail: "Not found." } };
    }),
  );
}

function wrap(ui: ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(mockApi);

test("organization panel opens", async () => {
  wrap(<OrganizationFormPanel onClose={() => {}} />);
  expect(await screen.findByRole("heading", { name: "Add organization" })).toBeInTheDocument();
});

// Regression: the form used to mount before the organization list loaded, so the pre-filled
// organization had no option yet and the select showed "Choose an organization".
test("Add contact from an organization page shows that organization selected", async () => {
  wrap(<ContactFormPanel organizationId={3} onClose={() => {}} />);
  const select = await screen.findByLabelText(/Organization/);
  expect(select).toHaveValue("3");
  expect(screen.getByRole("option", { name: "Meadow Grocers", selected: true })).toBeInTheDocument();
});

test("Add deal from a contact page shows the organization and contact selected, and only that organization's contacts", async () => {
  wrap(<DealFormPanel defaults={{ organizationId: 3, contactId: 12 }} onClose={() => {}} />);
  expect(await screen.findByLabelText(/Organization/)).toHaveValue("3");
  const contact = screen.getByLabelText(/Main contact/);
  expect(contact).toHaveValue("12");
  const offered = Array.from((contact as HTMLSelectElement).options).slice(1).map((o) => o.text);
  expect(offered).toEqual(["Hana Sato", "Liam Doyle"]);
});

test("required fields are announced as required", async () => {
  wrap(<DealFormPanel onClose={() => {}} />);
  expect(await screen.findByLabelText(/^Name/)).toHaveAttribute("aria-required", "true");
  expect(screen.getByLabelText(/Main contact/)).toHaveAttribute("aria-required", "true");
  expect(screen.getByLabelText(/Probability/)).not.toHaveAttribute("aria-required");
});

// Regression: a disabled stage select is left out of the submitted values, so a deal added into a
// pipeline column failed validation. The fixed stage must be saved.
test("a deal added with a fixed stage saves that stage", async () => {
  const user = userEvent.setup();
  wrap(<DealFormPanel defaults={{ stage: "Proposal", organizationId: 1, contactId: 10 }} stageFixed onClose={() => {}} />);
  const stage = await screen.findByLabelText(/Stage/);
  expect(stage).toHaveValue("Proposal");
  expect(stage).toHaveAttribute("readonly");
  await user.type(screen.getByLabelText(/^Name/), "Spa refill run");
  await user.type(screen.getByLabelText(/Value/), "5000");
  await user.type(screen.getByLabelText(/Close date/), "2027-01-15");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(posted).toHaveLength(1));
  expect(posted[0]).toEqual({
    path: "/deals",
    body: {
      name: "Spa refill run",
      organization_id: 1,
      contact_id: 10,
      stage: "Proposal",
      value_cents: 500000,
      probability: 50,
      close_date: "2027-01-15",
    },
  });
});


// Regression: after a delete, every query was refreshed, including the deleted record's own, which
// was still on screen. The server answered 404 and the browser logged a console error.
test("deleting a record does not fetch it again", async () => {
  const user = userEvent.setup();
  const onDone = vi.fn();
  wrap(<DeleteContact id={31} onClose={() => {}} onDone={onDone} />);
  expect(await screen.findByRole("heading", { name: "Delete Aisha Khan?" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 100));
  const after = calls.slice(calls.indexOf("DELETE /contacts/31") + 1);
  expect(after).not.toContain("GET /contacts/31");
});