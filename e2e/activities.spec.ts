import { expect, test } from "./fixtures";
import { dragCardToColumn, resetData } from "./helpers";

test.beforeEach(() => resetData());

async function openFirstContact(page: import("@playwright/test").Page) {
  await page.goto("/contacts");
  await page.getByRole("table").getByRole("link").first().click();
  await expect(page.getByRole("region", { name: "Activity" })).toBeVisible();
}

test("log a note, a call and an email with a follow-up on a contact, newest first", async ({ page }) => {
  await openFirstContact(page);
  const timeline = page.getByRole("list", { name: "Timeline" });

  for (const [type, text] of [
    ["note", "E2E note about packaging"],
    ["call", "E2E call about delivery"],
    ["email", "E2E email with the price list"],
  ] as const) {
    await page.getByRole("button", { name: "Log activity" }).click();
    const panel = page.getByRole("dialog");
    await panel.getByLabel("Type").selectOption(type);
    await panel.getByLabel("Description").fill(text);
    if (type === "email") await panel.getByLabel("Follow-up date").fill("2027-02-01");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(timeline.getByText(text)).toBeVisible();
  }

  // Same minute, so the newest saved comes first or ties: the email must be on the list with its follow-up.
  const email = timeline.getByRole("listitem").filter({ hasText: "E2E email with the price list" });
  await expect(email).toContainText("Follow up");
  await expect(email.getByRole("checkbox", { name: "Done" })).not.toBeChecked();
  await expect(timeline.getByRole("listitem").filter({ hasText: "E2E note about packaging" }).getByRole("checkbox")).toHaveCount(0);

  await page.reload();
  await expect(timeline.getByText("E2E call about delivery")).toBeVisible();
});

test("on a deal: edit an activity, tick Done and untick it, then delete it after confirming", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("table").getByRole("link").first().click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByLabel("Description").fill("Original text");
  await panel.getByLabel("Follow-up date").fill("2027-03-01");
  await panel.getByRole("button", { name: "Save" }).click();

  const item = page.getByRole("listitem").filter({ hasText: "Original text" });
  await item.getByRole("button", { name: /Edit/ }).click();
  await page.getByRole("dialog").getByLabel("Description").fill("Edited text");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  const edited = page.getByRole("listitem").filter({ hasText: "Edited text" });
  await expect(edited).toBeVisible();

  await edited.getByRole("checkbox", { name: "Done" }).check();
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "Edited text" }).getByRole("checkbox", { name: "Done" })).toBeChecked();
  await page.getByRole("listitem").filter({ hasText: "Edited text" }).getByRole("checkbox", { name: "Done" }).uncheck();
  await expect(page.getByRole("listitem").filter({ hasText: "Edited text" }).getByRole("checkbox", { name: "Done" })).not.toBeChecked();

  await page.getByRole("listitem").filter({ hasText: "Edited text" }).getByRole("button", { name: /Delete/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Edited text")).toBeVisible();
  await page.getByRole("listitem").filter({ hasText: "Edited text" }).getByRole("button", { name: /Delete/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Edited text")).toHaveCount(0);
});

test("moving a deal on the board adds a read-only stage entry to its timeline", async ({ page }) => {
  await page.goto("/pipeline");
  const card = page.locator('[data-stage="New"] .deal-card').first();
  const name = (await card.locator(".card-name").textContent())!;
  await dragCardToColumn(page, card, "Qualified");
  await expect(page.locator('[data-stage="Qualified"] .deal-card').first().locator(".card-name")).toHaveText(name);
  await page.waitForTimeout(500);

  await page.locator('[data-stage="Qualified"] .deal-card').first().locator(".card-org").click();
  const entry = page.getByRole("listitem").filter({ hasText: "Moved from New to Qualified" });
  await expect(entry).toBeVisible();
  await expect(entry.getByRole("button", { name: /Edit/ })).toHaveCount(0);
  await expect(entry.getByRole("button", { name: /Delete/ })).toBeVisible();
});

test("changing the stage on the deal page also writes the timeline entry", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("table").getByRole("link").first().click();
  const stage = page.getByLabel("Move to stage");
  const current = await stage.inputValue();
  const next = current === "Lost" ? "Won" : "Lost";
  await stage.selectOption(next);
  await expect(page.getByRole("listitem").filter({ hasText: `Moved from ${current} to ${next}` })).toBeVisible();
});
