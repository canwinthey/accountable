import { expect, test } from "./fixtures";
import { resetData } from "./helpers";

test.beforeEach(() => resetData());

test("every screen works with the internet blocked: fonts, charts and data all come from this machine", async ({ page }) => {
  const outside: string[] = [];
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });

  for (const path of ["/", "/pipeline", "/deals", "/contacts", "/organizations"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  await page.goto("/");
  await expect(page.locator('[aria-label="Line chart of revenue won by month"] path.recharts-area-curve')).toBeVisible();
  const fontsLoaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return ["Instrument Sans", "JetBrains Mono"].every((family) => document.fonts.check(`16px "${family}"`));
  });
  expect(fontsLoaded).toBe(true);
  expect(outside, "requests to other websites").toEqual([]);
});
