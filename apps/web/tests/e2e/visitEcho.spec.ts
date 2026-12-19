import { expect, test } from "@playwright/test";
import { decideVisit, forecastNote, type Visit } from "../../src/lib/knowable/visit";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("private village replies test Echo in sequence without teaching it its own decisions", async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.text().includes("Shader Error")) errors.push(msg.text());
  });
  await page.route("**/api/**", (route) => route.fulfill({ json: {} }));
  await page.addInitScript(() => {
    localStorage.setItem("echo.lang", "en");
    localStorage.setItem("echo.controls.seen", "1");
  });
  await page.goto("/parcel/84dcee5ffffffff?look=1", { waitUntil: "domcontentloaded" });
  const open = page.locator("[data-visit-echo]");
  await expect(open).toBeVisible({ timeout: 75000 });
  const keys = () =>
    page.evaluate(() =>
      Object.fromEntries(
        Object.keys(localStorage)
          .filter((k) => k.includes("knowable") || k.includes("ferry") || k.includes("calls"))
          .map((k) => [k, localStorage.getItem(k)]),
      ),
    );
  const before = await keys();
  await open.tap();
  await expect(page.locator("[data-preview-left]")).toHaveCount(0);
  await page.locator("[data-visit-note]").tap();
  await expect(page.locator("[data-visit-delegate]")).toHaveCount(0);
  await page.locator('[data-visit-choice="1"]').tap();
  // Replay the same favour, including its story slot. The generic preview
  // and the following all-day request each have different model inputs.
  const empty: Visit = { initial: [], log: [] };
  const favour = forecastNote(empty, "quick", undefined, 0);
  const declined = decideVisit(empty, "local", 0, favour, 1);
  const again = forecastNote(declined, "quick", undefined, 0).p;
  expect(favour.p).toBe(0.5);
  expect(again).toBeLessThan(favour.p);
  await expect(page.locator("[data-visit-change]")).toContainText("50% → " + Math.round(100 * again) + "%");
  await page.locator("[data-visit-next]").tap();
  await expect(page.locator("[data-visit-conversation]")).toContainText("The post held");
  await page.locator("[data-visit-delegate]").tap();
  await expect(page.locator("[data-visit-result]")).toContainText("Echo replied");
  await page.locator("[data-visit-next]").tap();
  await page.locator('[data-visit-choice="0"]').tap();
  await page.getByText("Review predictions").tap();
  await expect(page.locator("[data-visit-summary]")).toContainText("0 of 1");
  const estimates = page.locator("[data-visit-estimates]");
  const old = await estimates.innerText();
  await page.locator('[data-ignore="0"]').tap();
  await expect(estimates).not.toHaveText(old);
  await expect(page.locator("[data-visit-summary]")).toContainText("0 of 1");
  await page.keyboard.press("Escape");
  await expect(open).toContainText("0/1");
  await expect(page.locator("[data-preview-left]")).toBeVisible();
  expect(await keys()).toEqual(before);
  expect(errors).toEqual([]);
});

test("a phone run completes its three camera phases and releases the canvas", async ({ page }) => {
  test.setTimeout(120000);
  await page.route("**/api/**", (route) => route.fulfill({ json: {} }));
  await page.goto("/mobile-test", { waitUntil: "domcontentloaded" });
  await page.locator("[data-run-test]").tap();
  await expect(page.locator("[data-phase=ready]")).toBeVisible({ timeout: 75000 });
  const table = page.locator("[data-benchmark-results]");
  await expect(table).toBeVisible({ timeout: 30000 });
  await expect(table.locator("tbody tr")).toHaveCount(4);
  for (const cell of await table.locator("tbody tr td:nth-child(2)").all())
    expect(Number(await cell.innerText())).toBeGreaterThan(0);
  await expect(page.locator("canvas")).toHaveCount(0);
});
