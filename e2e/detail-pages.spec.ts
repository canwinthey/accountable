import { expect, test } from "./fixtures";
import { apiDeals, resetData } from "./helpers";

test.beforeEach(() => resetData());

interface ApiContact {
  id: number;
  name: string;
  organization_id: number;
  organization_name: string;
}

test("an organization page lists its contacts and deals, and the links go to them", async ({ page, request }) => {
  const deal = (await apiDeals(request))[0];
  const org = (await (await request.get(`/api/organizations/${deal.organization_id}`)).json()) as {
    name: string;
    contacts: ApiContact[];
    deals: { id: number; name: string }[];
  };

  await page.goto(`/organizations/${deal.organization_id}`);
  await expect(page.getByRole("heading", { name: org.name, level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Contacts" }).getByRole("link")).toHaveCount(org.contacts.length);
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("link")).toHaveCount(org.deals.length);

  await page.getByRole("region", { name: "Deals" }).getByRole("link", { name: org.deals[0].name }).click();
  await expect(page).toHaveURL(new RegExp(`/deals/${org.deals[0].id}$`));
  await page.getByRole("link", { name: org.name }).first().click();
  await expect(page).toHaveURL(new RegExp(`/organizations/${deal.organization_id}$`));
});

test("a contact page shows their organization, deals and timeline", async ({ page, request }) => {
  const deal = (await apiDeals(request))[0];
  const contact = (await (await request.get(`/api/contacts/${deal.contact_id}`)).json()) as ApiContact & {
    deals: { name: string }[];
    activities: unknown[];
  };

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { name: contact.name, level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" }).getByRole("link", { name: contact.organization_name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("link", { name: contact.deals[0].name })).toBeVisible();
  await expect(page.getByRole("list", { name: "Timeline" }).getByRole("listitem")).toHaveCount(contact.activities.length);

  await page.getByRole("link", { name: "Contacts" }).first().click();
  await expect(page).toHaveURL(/\/contacts$/);
});

test("a deal page shows its facts, its late flag and a timeline with stage changes", async ({ page, request }) => {
  const late = (await apiDeals(request)).find((d) => d.is_late)!;
  await page.goto(`/deals/${late.id}`);
  await expect(page.getByRole("heading", { name: late.name, level: 1 })).toBeVisible();
  await expect(page.locator(".late-badge")).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" })).toContainText(/days? late/);
  await expect(page.getByRole("region", { name: "Details" }).getByRole("link").first()).toBeVisible();

  await page.getByLabel("Move to stage").selectOption("Lost");
  await expect(page.getByRole("listitem").filter({ hasText: /Moved from .* to Lost/ })).toBeVisible();
  await expect(page.locator(".late-badge")).toHaveCount(0);
});

test("a bad address says Page not found without calling the API", async ({ page }) => {
  const apiCalls: string[] = [];
  page.on("request", (r) => r.url().includes("/api/deals/") && apiCalls.push(r.url()));
  await page.goto("/deals/abc");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  expect(apiCalls).toEqual([]);
});
