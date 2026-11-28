import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "./fixtures";
import { resetData } from "./helpers";
import { TEST_DB } from "./playwright.config";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test.beforeEach(() => resetData());

test("a change survives a reload and the seed command puts the sample data back", async ({ page, request }) => {
  await page.goto("/organizations");
  await expect(page.getByRole("table").getByRole("link").first()).toBeVisible();
  const rowsBefore = await page.getByRole("table").getByRole("row").count();

  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Persistence Test Co");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Persistence Test Co" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Persistence Test Co" })).toBeVisible();

  // The same command as `npm run seed`, pointed at the test database.
  execSync("node scripts/seed.mjs", { cwd: root, env: { ...process.env, ACCOUNTABLE_DB: TEST_DB }, stdio: "pipe" });
  await page.reload();
  await expect(page.getByRole("link", { name: "Persistence Test Co" })).toHaveCount(0);
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(rowsBefore);
  expect((await (await request.get("/api/organizations")).json()).length).toBe(14);
});
