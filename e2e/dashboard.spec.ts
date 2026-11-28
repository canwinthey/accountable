import { expect, test } from "./fixtures";
import { apiDeals, moneyToCents, resetData } from "./helpers";

test.beforeEach(() => resetData());

interface DashboardApi {
  summary: {
    open_value_cents: number;
    expected_cents: number;
    won_value_cents: number;
    won_deals: number;
    late_deals: number;
    open_deals: number;
  };
  follow_ups: { id: number; description: string; is_overdue: boolean }[];
}

const tile = (page: import("@playwright/test").Page, label: string) =>
  page.locator(".tile").filter({ has: page.getByText(label, { exact: true }) });

test("the tiles show the same figures as the API", async ({ page, request }) => {
  const { summary } = (await (await request.get("/api/dashboard")).json()) as DashboardApi;
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  const value = async (label: string) => (await tile(page, label).locator(".tile-value").textContent())!;
  expect(moneyToCents(await value("Open pipeline"))).toBe(summary.open_value_cents);
  expect(moneyToCents(await value("Expected revenue"))).toBe(summary.expected_cents);
  expect(moneyToCents(await value("Won, last 6 months"))).toBe(summary.won_value_cents);
  expect(Number(await value("Deals won"))).toBe(summary.won_deals);
  expect(Number(await value("Late deals"))).toBe(summary.late_deals);
});

test("every panel shows data: charts, funnel, follow-ups and recent activity", async ({ page }) => {
  await page.goto("/");
  for (const name of [
    "Revenue won by month",
    "Deals won by month",
    "Pipeline funnel",
    "Expected revenue by close month",
    "Follow-ups",
    "Recent activity",
  ]) {
    await expect(page.getByRole("region", { name })).toBeVisible();
  }
  await expect(page.locator('[aria-label="Line chart of revenue won by month"] path.recharts-area-curve')).toBeVisible();
  await expect(page.locator('[aria-label="Bar chart of deals won by month"] .recharts-bar-rectangle').first()).toBeVisible();
  await expect(page.locator('[aria-label="Bar chart of expected revenue by close month"] .recharts-bar-rectangle').first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Pipeline funnel" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem")).toHaveCount(10);
  await expect(page.getByRole("region", { name: "Follow-ups" }).locator(".overdue").first()).toBeVisible();
});

test("hovering a bar shows its exact value", async ({ page }) => {
  await page.goto("/");
  const chart = page.locator('[aria-label="Bar chart of deals won by month"]');
  await chart.locator(".recharts-bar-rectangle").first().hover();
  await expect(chart.locator(".recharts-tooltip-wrapper")).toContainText(/\d+ deals?/);

  const money = page.locator('[aria-label="Bar chart of expected revenue by close month"]');
  await money.locator(".recharts-bar-rectangle").nth(1).hover();
  await expect(money.locator(".recharts-tooltip-wrapper")).toContainText(/\$[\d,]+ USD/);
});

test("ticking a follow-up Done removes it straight away and it stays gone", async ({ page, request }) => {
  await page.goto("/");
  const panel = page.getByRole("region", { name: "Follow-ups" });
  const first = panel.getByRole("listitem").first();
  const text = (await first.locator(".row-title").textContent())!;
  const owner = (await first.locator(".row-sub").textContent())!;
  const before = ((await (await request.get("/api/dashboard")).json()) as DashboardApi).follow_ups.length;

  await first.getByRole("checkbox").click();
  await expect(panel.getByRole("listitem").filter({ hasText: owner }).filter({ hasText: text })).toHaveCount(0);
  await expect
    .poll(async () => ((await (await request.get("/api/dashboard")).json()) as DashboardApi).follow_ups.length)
    .toBe(before - 1);
  await page.reload();
  await expect(panel).toBeVisible();
});

test("Show all expands the follow-ups in place", async ({ page, request }) => {
  const total = ((await (await request.get("/api/dashboard")).json()) as DashboardApi).follow_ups.length;
  test.skip(total <= 8, "needs more than 8 follow-ups");
  await page.goto("/");
  const panel = page.getByRole("region", { name: "Follow-ups" });
  await expect(panel.getByRole("listitem")).toHaveCount(8);
  await panel.getByRole("button", { name: /Show all/ }).click();
  await expect(panel.getByRole("listitem")).toHaveCount(total);
});

test("winning a deal changes the won figures the next time the dashboard is shown", async ({ page, request }) => {
  await page.goto("/");
  const wonBefore = Number(await tile(page, "Deals won").locator(".tile-value").textContent());
  const lateBefore = Number(await tile(page, "Late deals").locator(".tile-value").textContent());

  const open = (await apiDeals(request)).find((d) => d.stage === "Proposal")!;
  await page.goto(`/deals/${open.id}`);
  await page.getByLabel("Move to stage").selectOption("Won");
  await expect(page.getByText("Moved to Won.")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(tile(page, "Deals won").locator(".tile-value")).toHaveText(String(wonBefore + 1));
  expect(Number(await tile(page, "Late deals").locator(".tile-value").textContent())).toBeLessThanOrEqual(lateBefore);
});

test("a new follow-up shows on the dashboard", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("table").getByRole("link").first().click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByLabel("Description").fill("Dashboard follow-up check");
  await panel.getByLabel("Follow-up date").fill("2026-01-05");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Activity logged.")).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  const row = page.getByRole("region", { name: "Follow-ups" }).getByRole("listitem").filter({ hasText: "Dashboard follow-up check" });
  await expect(row).toBeVisible();
  await expect(row.locator(".overdue")).toContainText("overdue");
});
