/**
 * Whoever waits for the village sees the village (C116): its picture in black and white, where the real one will be, and
 * over it only the name and one line. Once the world is there the picture goes, and it never keeps a key or a press from
 * what is under it. Another parcel has no picture, and does not borrow this one's.
 *
 * Run:  cd apps/web && npx playwright test tests/e2e/doorPicture.spec.ts --project=chromium
 */
import { expect, test } from "@playwright/test";

import { OPEN_VILLAGE_PATH } from "../../src/lib/openVillage";

test("the village's picture stands there until the village does", async ({ page }) => {
  test.setTimeout(240_000);
  // the world's code is kept back, so that there is something to wait for
  let go = () => {};
  const held = new Promise<void>((on) => (go = on));
  await page.route(/\/v1\/walk|\/world\//, (route) => held.then(() => route.continue()));
  await page.goto(OPEN_VILLAGE_PATH, { waitUntil: "domcontentloaded" });
  const load = page.locator("[data-village-loading]"), picture = load.locator("img");
  // the server's own waiting page and the page that follows it are both there for a moment
  await expect(load).toHaveCount(1, { timeout: 30_000 });
  await expect(load).toContainText(/Loading the village/);
  const shown = await picture.evaluate(async (i: HTMLImageElement) => (await i.decode(), { wide: i.naturalWidth, at: i.currentSrc }));
  // a phone gets the middle of the view, sharper
  const { width, height } = page.viewportSize()!, tall = height > width;
  expect(shown.wide).toBeGreaterThan(tall ? 600 : 1000);
  expect(new URL(shown.at).pathname).toMatch(tall ? /^\/assets\/door-tall-[0-9a-f]{12}\.webp$/ : /^\/assets\/door-wide-[0-9a-f]{12}\.webp$/);
  await page.waitForTimeout(1000);
  go();
  await page.locator("[data-phase='ready']").waitFor({ timeout: 180_000 });
  await expect(load).toHaveCount(0, { timeout: 5000 });
});

test("another parcel is white while it loads", async ({ page }) => {
  await page.goto("/parcel/8482589ffffffff", { waitUntil: "commit" });
  await expect(page.locator("[data-village-loading]").first()).toBeVisible();
  expect(await page.locator("[data-village-loading] img").count()).toBe(0);
});
