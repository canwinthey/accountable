import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { TEST_DB } from "./playwright.config";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Put the test database back to the sample data. The app keeps running, so a reload shows it. */
export function resetData(): void {
  execSync("uv run python -m backend.app.seed", {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DB: TEST_DB },
    stdio: "pipe",
  });
}

export interface ApiDeal {
  id: number;
  name: string;
  stage: string;
  probability: number;
  position: number;
  value_cents: number;
  close_date: string;
  is_late: boolean;
  organization_id: number;
  contact_id: number;
}

export async function apiDeals(request: APIRequestContext): Promise<ApiDeal[]> {
  const response = await request.get("/api/deals");
  return response.json();
}

/**
 * Drag a card with real mouse moves in steps (the board needs a few movement events to start a drag).
 * `toX` and `toY` are page coordinates of the drop point.
 */
export async function dragCardTo(page: Page, card: Locator, toX: number, toY: number): Promise<void> {
  const box = await card.boundingBox();
  if (!box) throw new Error("Card is not visible");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 6);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + 40, { steps: 5 });
  await page.mouse.move(toX, toY, { steps: 15 });
  await page.waitForTimeout(250);
  await page.mouse.up();
}

/** Drop a card into the top of a column. */
export async function dragCardToColumn(page: Page, card: Locator, stage: string): Promise<void> {
  const lane = await page.locator(`[data-stage="${stage}"] .lane-cards`).boundingBox();
  if (!lane) throw new Error(`Column ${stage} is not visible`);
  await dragCardTo(page, card, lane.x + lane.width / 2, lane.y + 24);
}

export function moneyToCents(text: string): number {
  return Math.round(Number(text.replace(/[^0-9.]/g, "")) * 100);
}
