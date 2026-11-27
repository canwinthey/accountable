import { expect, test } from "./fixtures";

test("the app starts and shows the frontend", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Accountable" })).toBeVisible();
  await expect(page.getByText("Stages: New, Qualified, Proposal, Negotiation, Won, Lost")).toBeVisible();
});
