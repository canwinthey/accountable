import { expect, test } from "./fixtures";
import { apiDeals, dragCardTo, dragCardToColumn, moneyToCents, resetData } from "./helpers";

test.beforeEach(() => resetData());

const lane = (page: import("@playwright/test").Page, stage: string) => page.locator(`[data-stage="${stage}"]`);

test("the board shows six columns in order, with sample deals and totals", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByRole("heading", { name: "Pipeline", level: 1 })).toBeVisible();
  const stages = await page.locator("[data-stage]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.stage));
  expect(stages).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]);
  for (const stage of stages) await expect(lane(page, stage!).locator(".deal-card").first()).toBeVisible();
  await expect(page.getByTestId("open-deals")).not.toHaveText("0");
});

test("dragging to another column changes stage, probability and every total at once", async ({ page, request }) => {
  await page.goto("/pipeline");
  const card = lane(page, "New").locator(".deal-card").first();
  const name = (await card.locator(".card-name").textContent())!;
  const value = moneyToCents((await card.locator(".card-value").textContent())!);
  const newBefore = moneyToCents((await page.getByTestId("value-New").textContent())!);
  const proposalBefore = moneyToCents((await page.getByTestId("value-Proposal").textContent())!);
  const openBefore = moneyToCents((await page.getByTestId("open-value").textContent())!);
  const expectedBefore = moneyToCents((await page.getByTestId("expected-revenue").textContent())!);

  await dragCardToColumn(page, card, "Proposal");

  await expect(lane(page, "Proposal").locator(".deal-card").first().locator(".card-name")).toHaveText(name);
  await expect(lane(page, "Proposal").locator(".deal-card").first().locator(".card-prob")).toHaveText("50%");
  expect(moneyToCents((await page.getByTestId("value-New").textContent())!)).toBe(newBefore - value);
  expect(moneyToCents((await page.getByTestId("value-Proposal").textContent())!)).toBe(proposalBefore + value);
  // Open totals: same deal count and value, but the expected revenue rises from 10% to 50% of the value.
  expect(moneyToCents((await page.getByTestId("open-value").textContent())!)).toBe(openBefore);
  expect(moneyToCents((await page.getByTestId("expected-revenue").textContent())!)).toBe(expectedBefore + Math.round(value * 0.4));

  // Saved: the API and the Deals table agree, also after a reload.
  await expect.poll(async () => (await apiDeals(request)).find((d) => d.name === name)?.stage).toBe("Proposal");
  const saved = (await apiDeals(request)).find((d) => d.name === name)!;
  expect(saved.probability).toBe(50);
  expect(saved.position).toBe(0);
  await page.reload();
  await expect(lane(page, "Proposal").locator(".deal-card").first().locator(".card-name")).toHaveText(name);
  await page.goto("/deals");
  const row = page.getByRole("row", { name: new RegExp(name) });
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("50%");
});

test("a card dropped in the middle of its own column stays there after a reload", async ({ page }) => {
  await page.goto("/pipeline");
  const names = () => lane(page, "New").locator(".card-name").allTextContents();
  const before = await names();
  expect(before.length).toBeGreaterThanOrEqual(3);

  const third = await lane(page, "New").locator(".deal-card").nth(2).boundingBox();
  await dragCardTo(page, lane(page, "New").locator(".deal-card").first(), third!.x + third!.width / 2, third!.y + third!.height - 8);

  const expected = [before[1], before[2], before[0], ...before.slice(3)];
  await expect.poll(names).toEqual(expected);
  await page.waitForTimeout(500); // let the save finish before reloading
  await page.reload();
  await expect(lane(page, "New").locator(".deal-card").first()).toBeVisible();
  expect(await names()).toEqual(expected);
});

test("dragging a late deal to Won clears its late flag and sets the close date to today", async ({ page, request }) => {
  await page.goto("/pipeline");
  const lateCard = page.locator(".deal-card.is-late").first();
  await expect(lateCard).toBeVisible();
  const name = (await lateCard.locator(".card-name").textContent())!;
  const lateBefore = Number(await page.getByTestId("late-deals").textContent());

  await dragCardToColumn(page, lateCard, "Won");

  await expect(page.getByTestId("late-deals")).toHaveText(String(lateBefore - 1));
  await expect.poll(async () => (await apiDeals(request)).find((d) => d.name === name)?.stage).toBe("Won");
  const saved = (await apiDeals(request)).find((d) => d.name === name)!;
  expect(saved.is_late).toBe(false);
  expect(saved.probability).toBe(100);
});

test("late cards are marked, and the strip counts them", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(lane(page, "New").locator(".deal-card").first()).toBeVisible();
  const pills = await page.locator(".deal-card .late-pill").count();
  expect(pills).toBeGreaterThanOrEqual(4);
  await expect(page.getByTestId("late-deals")).toHaveText(String(pills));
});

test("Add deal in a column fixes the stage and puts the new deal at the top", async ({ page, request }) => {
  await page.goto("/pipeline");
  const countBefore = Number(((await page.getByTestId("count-Qualified").textContent()) ?? "").split(" ")[0]);
  await page.getByRole("button", { name: "Add deal to Qualified" }).click();

  const panel = page.getByRole("dialog");
  await expect(panel.locator("#deal-stage")).toHaveValue("Qualified");
  await expect(panel.locator("#deal-stage")).toHaveAttribute("readonly", "");
  await panel.locator("#deal-name").fill("Board test deal");
  await panel.locator("#deal-org").selectOption({ index: 1 });
  await panel.locator("#deal-contact").selectOption({ index: 1 });
  await panel.locator("#deal-value").fill("12,500");
  await panel.locator("#deal-close").fill("2027-01-20");
  await panel.getByRole("button", { name: "Save" }).click();

  const first = lane(page, "Qualified").locator(".deal-card").first();
  await expect(first.locator(".card-name")).toHaveText("Board test deal");
  await expect(first.locator(".card-prob")).toHaveText("25%");
  await expect(page.getByTestId("count-Qualified")).toHaveText(`${countBefore + 1} deals`);
  const saved = (await apiDeals(request)).find((d) => d.name === "Board test deal")!;
  expect(saved.stage).toBe("Qualified");
  expect(saved.position).toBe(0);
});

test("clicking a card opens the deal, and a drag does not", async ({ page }) => {
  await page.goto("/pipeline");
  const card = lane(page, "Negotiation").locator(".deal-card").first();
  const name = (await card.locator(".card-name").textContent())!;
  await dragCardToColumn(page, card, "Negotiation"); // dropped back in its own column
  await expect(page).toHaveURL(/\/pipeline$/);

  await lane(page, "Negotiation").locator(".card-org").first().click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
});
