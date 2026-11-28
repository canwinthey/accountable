import { expect, test } from "./fixtures";
import { apiDeals, resetData } from "./helpers";

test.beforeEach(() => resetData());

const firstColumn = (page: import("@playwright/test").Page) => page.locator("table.data tbody tr td:first-child");

interface ApiContact {
  id: number;
  name: string;
  status: string;
}

test("filter by status, combined with search, and kept in the address", async ({ page, request }) => {
  const all = (await (await request.get("/api/contacts")).json()) as ApiContact[];
  const leads = all.filter((c) => c.status === "lead");
  expect(leads.length).toBeGreaterThan(0);

  await page.goto("/contacts");
  await expect(firstColumn(page)).toHaveCount(all.length);

  await page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name: "Lead" }).click();
  await expect(firstColumn(page)).toHaveCount(leads.length);
  await expect(page).toHaveURL(/status=lead/);
  for (const chip of await page.locator("table.data .chip").allTextContents()) expect(chip).toBe("Lead");

  const word = leads[0].name.split(" ")[0];
  await page.getByLabel("Search contacts").fill(word);
  await expect(firstColumn(page).first()).toContainText(word);
  const combined = await firstColumn(page).count();
  expect(combined).toBeGreaterThan(0);
  expect(combined).toBeLessThanOrEqual(leads.length);

  await page.reload();
  await expect(page.getByRole("button", { name: "Lead", pressed: true })).toBeVisible();
  await expect(page.getByLabel("Search contacts")).toHaveValue(word);
  await expect(firstColumn(page)).toHaveCount(combined);

  await page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name: "All" }).click();
  await page.getByLabel("Search contacts").fill("");
  await expect(firstColumn(page)).toHaveCount(all.length);
});

test("add a contact, edit it, and both persist", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const panel = page.getByRole("dialog");

  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByText("Enter a name.")).toBeVisible();
  await expect(panel.getByText("Choose an organization.")).toBeVisible();
  await panel.getByLabel("Email").fill("not-an-email");
  await panel.getByLabel("Name").fill("Casey Testwell");
  await panel.getByLabel("Organization").selectOption({ index: 1 });
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByText("Enter a valid email address.")).toBeVisible();

  await panel.getByLabel("Email").fill("casey@example.com");
  await panel.getByLabel("Job title").fill("Buyer");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Casey Testwell" })).toBeVisible();

  await page.getByRole("button", { name: "Edit Casey Testwell" }).click();
  await page.getByRole("dialog").getByLabel("Status").selectOption("customer");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Contact saved.")).toBeVisible();

  await page.reload();
  const row = page.getByRole("row", { name: /Casey Testwell/ });
  await expect(row).toContainText("Customer");
  await expect(row).toContainText("casey@example.com");
});

test("a contact who is the main contact on a deal cannot be deleted", async ({ page, request }) => {
  const deal = (await apiDeals(request))[0];
  const contacts = (await (await request.get("/api/contacts")).json()) as ApiContact[];
  const name = contacts.find((c) => c.id === deal.contact_id)!.name;

  await page.goto("/contacts");
  await page.getByRole("button", { name: `Delete ${name}` }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByRole("heading", { name: `${name} can't be deleted` })).toBeVisible();
  await expect(dialog).toContainText("is the main contact on");
  await expect(dialog.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("link", { name })).toBeVisible();
});

test("deleting a contact explains it removes their activities, and does so", async ({ page, request }) => {
  const org = (await (await request.get("/api/organizations")).json())[0];
  const created = await request.post("/api/contacts", { data: { name: "Delete Me", organization_id: org.id } });
  const contact = await created.json();
  await request.post("/api/activities", { data: { type: "note", description: "To be removed", contact_id: contact.id } });

  await page.goto("/contacts");
  await page.getByRole("button", { name: "Delete Delete Me" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Their 1 activity will be deleted too.");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("link", { name: "Delete Me" })).toHaveCount(0);

  const gone = await request.get(`/api/contacts/${contact.id}`);
  expect(gone.status()).toBe(404);
});
