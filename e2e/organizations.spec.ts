import { expect, test } from "./fixtures";
import { resetData } from "./helpers";

test.beforeEach(() => resetData());

const firstColumn = (page: import("@playwright/test").Page) => page.locator("table.data tbody tr td:first-child");

async function addOrganization(page: import("@playwright/test").Page, name: string, industry = "") {
  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByLabel("Name").fill(name);
  if (industry) await panel.getByLabel("Industry").fill(industry);
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name })).toBeVisible();
}

test("lists the sample organizations and searches them", async ({ page }) => {
  await page.goto("/organizations");
  await expect(firstColumn(page)).toHaveCount(14);

  await page.getByLabel("Search organizations").fill("hotels");
  const names = await firstColumn(page).allTextContents();
  expect(names.length).toBeGreaterThan(0);
  expect(names.length).toBeLessThan(14);
  await expect(page).toHaveURL(/q=hotels/);

  await page.getByLabel("Search organizations").fill("zzzz-no-match");
  await expect(page.getByText("Nothing matches your search or filter.")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(firstColumn(page)).toHaveCount(14);
});

test("clicking a heading sorts, and clicking again reverses", async ({ page }) => {
  await page.goto("/organizations");
  await expect(firstColumn(page)).toHaveCount(14);
  const ascending = (await firstColumn(page).allTextContents()).map((n) => n.trim());
  expect(ascending).toEqual([...ascending].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })));

  await page.getByRole("button", { name: "Name" }).click();
  const descending = (await firstColumn(page).allTextContents()).map((n) => n.trim());
  expect(descending).toEqual([...ascending].reverse());
  await expect(page.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "descending");

  await page.getByRole("button", { name: "Contacts" }).click();
  await expect(page.getByRole("columnheader", { name: /Contacts/ })).toHaveAttribute("aria-sort", "ascending");
});

test("add: empty name is refused, then a new organization appears and survives a reload", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog").getByText("Enter a name.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(firstColumn(page)).toHaveCount(14);

  await addOrganization(page, "Zephyr Soap Supplies", "Wholesalers");
  await expect(firstColumn(page)).toHaveCount(15);
  await page.reload();
  await expect(page.getByRole("link", { name: "Zephyr Soap Supplies" })).toBeVisible();
});

test("a duplicate name is refused with a message", async ({ page, consoleProblems }) => {
  await page.goto("/organizations");
  await expect(firstColumn(page)).toHaveCount(14);
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("harbour spa");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog").getByText(/already/i)).toBeVisible();
  // The browser logs the refused request itself. That one message is expected here and nothing else.
  expect(consoleProblems.join("\n")).toContain("422");
  consoleProblems.length = 0;
});

test("edit changes the record and the change persists", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Edit Harbour Spa" }).click();
  await page.getByRole("dialog").getByLabel("Industry").fill("Day spas");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("row", { name: /Harbour Spa/ })).toContainText("Day spas");
});

test("deleting one with contacts or deals is blocked and names them", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Delete Harbour Spa" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByRole("heading", { name: "Harbour Spa can't be deleted" })).toBeVisible();
  await expect(dialog).toContainText(/Delete or reassign them first/);
  await expect(dialog.getByRole("listitem").first()).toContainText(/Contact:|Deal:/);
  await expect(dialog.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("link", { name: "Harbour Spa" })).toBeVisible();
});

test("an empty organization is deleted only after confirming", async ({ page }) => {
  await page.goto("/organizations");
  await addOrganization(page, "Temporary Co");

  await page.getByRole("button", { name: "Delete Temporary Co" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("link", { name: "Temporary Co" })).toBeVisible();

  await page.getByRole("button", { name: "Delete Temporary Co" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Delete Temporary Co?");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("link", { name: "Temporary Co" })).toHaveCount(0);
  await page.reload();
  await expect(firstColumn(page)).toHaveCount(14);
});
