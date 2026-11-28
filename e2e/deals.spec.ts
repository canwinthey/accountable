import { expect, test } from "./fixtures";
import { apiDeals, moneyToCents, resetData } from "./helpers";

test.beforeEach(() => resetData());

const cells = (page: import("@playwright/test").Page, columnIndex: number) =>
  page.locator(`table.data tbody tr td:nth-child(${columnIndex})`);

test("search finds deals by name, organization, contact or stage", async ({ page, request }) => {
  const all = await apiDeals(request);
  await page.goto("/deals");
  await expect(page.locator("table.data tbody tr")).toHaveCount(all.length);

  await page.getByLabel("Search deals").fill("negotiation");
  const expected = all.filter((d) => d.stage === "Negotiation").length;
  await expect(page.locator("table.data tbody tr")).toHaveCount(expected);
  for (const chip of await page.locator("table.data tbody .chip").allTextContents()) expect(chip).toBe("Negotiation");
});

test("clicking the Value heading sorts by amount, not by text", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Value" }).click();
  await expect(page.getByRole("columnheader", { name: /Value/ })).toHaveAttribute("aria-sort", "ascending");
  const asc = (await cells(page, 5).allTextContents()).map(moneyToCents);
  expect(asc).toEqual([...asc].sort((a, b) => a - b));

  await page.getByRole("button", { name: "Value" }).click();
  await expect(page.getByRole("columnheader", { name: /Value/ })).toHaveAttribute("aria-sort", "descending");
  const desc = (await cells(page, 5).allTextContents()).map(moneyToCents);
  expect(desc).toEqual([...asc].reverse());
});

test("the default order is by close date, and late open deals stand out", async ({ page }) => {
  await page.goto("/deals");
  await expect(page.getByRole("columnheader", { name: /Close date/ })).toHaveAttribute("aria-sort", "ascending");
  await expect(page.locator("table.data tbody .late-badge").first()).toBeVisible();
  await expect(page.locator("table.data tbody .late-text").first()).toBeVisible();
});

test("add a deal: the contact list follows the organization, and the deal persists", async ({ page, request }) => {
  const orgs = (await (await request.get("/api/organizations")).json()) as { id: number; name: string }[];
  const contacts = (await (await request.get("/api/contacts")).json()) as { name: string; organization_id: number }[];
  const org = orgs.find((o) => contacts.some((c) => c.organization_id === o.id))!;
  const inOrg = contacts.filter((c) => c.organization_id === org.id).map((c) => c.name);

  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByText("Enter a name.")).toBeVisible();
  await expect(panel.getByText("Choose an organization.")).toBeVisible();

  await panel.getByLabel("Name").fill("Spring candle bundle");
  await panel.getByLabel("Organization").selectOption({ label: org.name });
  const offered = (await panel.getByLabel("Main contact").locator("option").allTextContents()).filter((t) => !t.startsWith("Choose"));
  expect(offered.sort()).toEqual(inOrg.sort());
  await panel.getByLabel("Main contact").selectOption({ label: inOrg[0] });
  await panel.getByLabel("Stage").selectOption("Proposal");
  await expect(panel.getByLabel("Probability (%)")).toHaveValue("50");
  await panel.getByLabel("Value (USD)").fill("not money");
  await panel.getByLabel("Close date").fill("2027-02-14");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByText(/Enter an amount of 0 or more/)).toBeVisible();
  await panel.getByLabel("Value (USD)").fill("12,400");
  await panel.getByRole("button", { name: "Save" }).click();

  await page.getByLabel("Search deals").fill("Spring candle");
  const row = page.getByRole("row", { name: /Spring candle bundle/ });
  await expect(row).toContainText("$12,400 USD");
  await expect(row).toContainText("50%");
  await page.reload();
  await expect(page.getByRole("row", { name: /Spring candle bundle/ })).toBeVisible();
});

test("a hand-set probability stays until the stage changes, then resets to the stage default", async ({ page, request }) => {
  const deal = (await apiDeals(request)).find((d) => d.stage === "Qualified")!;
  await page.goto(`/deals/${deal.id}`);

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("dialog").getByLabel("Probability (%)").fill("40");
  await page.getByRole("dialog").getByLabel("Name").fill(`${deal.name} v2`);
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved.")).toBeVisible();
  await expect(page.getByRole("heading", { name: `${deal.name} v2`, level: 1 })).toBeVisible();
  expect((await apiDeals(request)).find((d) => d.id === deal.id)!.probability).toBe(40);

  await page.getByLabel("Move to stage").selectOption("Negotiation");
  await expect(page.getByText("Moved to Negotiation.")).toBeVisible();
  expect((await apiDeals(request)).find((d) => d.id === deal.id)!.probability).toBe(75);
});

test("delete asks first and says what it removes", async ({ page, request }) => {
  const deal = (await apiDeals(request))[0];
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(`Delete ${deal.name}?`);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: deal.name, level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/deals$/);
  expect((await apiDeals(request)).some((d) => d.id === deal.id)).toBe(false);
});
