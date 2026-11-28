import { expect, test } from "./fixtures";

test("the app starts on the Dashboard and the tables show sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dashboard" })).toHaveClass(/active/);

  for (const [link, table] of [
    ["Organizations", "organizations"],
    ["Contacts", "contacts"],
    ["Deals", "deals"],
  ] as const) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { name: link, level: 1 })).toBeVisible();
    await expect(page.getByRole("table", { name: table }).locator("tbody tr").first()).toBeVisible();
  }
});
