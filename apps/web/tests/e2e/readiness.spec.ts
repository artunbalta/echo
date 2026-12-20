import { expect, test } from "@playwright/test";
import { actionForecast, remember, toHabit, packMemory } from "../../src/lib/knowable/habits";
import type { Visit } from "../../src/lib/knowable/visit";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
test("a measured choice unlocks a real handoff and a delegated act never trains the bar", async ({ page }) => {
  test.setTimeout(170000);
  const key = "echo.village.memory.v1.guest";
  let s: Visit = { initial: [], log: [] };
  for (let i = 0; i < 6; i++) {
    const m = actionForecast(s, "shell", [{ id: "pick-up" }, { id: "examine" }]);
    s = remember(s, { ...toHabit("examine", "shell", m.winner?.id), trial: m.trial });
  }
  await page.route("**/api/**", (r) => r.fulfill({ json: {} }));
  await page.addInitScript(
    ({ key, value }) => {
      Date.now = () => Date.parse("2026-12-18T00:05:20Z");
      localStorage.setItem("echo.controls.seen", "1");
      localStorage.setItem("echo.lang", "en");
      localStorage.setItem(key, value);
    },
    { key, value: packMemory(s) },
  );
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/parcel/84dcee5ffffffff?look=1", { waitUntil: "domcontentloaded" });
  const hud = page.locator("[data-readiness=gather]");
  await expect(hud).toBeVisible({ timeout: 75000 });
  await expect(hud).toHaveAttribute("data-readiness-score", "50");
  const timer = await page.locator("[data-preview-left]").boundingBox();
  const rect = (await hud.boundingBox())!;
  if (timer) expect(timer.y + timer.height).toBeLessThan(rect.y);
  await expect(page.locator("[data-echo-handoff]")).toHaveCount(0);
  await page.locator("[data-action=examine]").tap();
  const next = page.locator("[data-echo-handoff=examine]");
  await expect(next).toBeVisible({ timeout: 18000 });
  await expect(hud).toContainText("Ready");
  const record = () => page.evaluate((k) => localStorage.getItem(k), key);
  const before = await record();
  expect(JSON.parse(before!).actions).toHaveLength(7);
  await next.tap();
  await expect(page.locator("[data-acting=examine]")).toBeVisible();
  await expect(next).toBeVisible({ timeout: 18000 });
  expect(await record()).toBe(before);
  await hud.tap();
  await expect(page.locator("[data-skill=gather]")).toContainText("6/6");
  await expect(page.locator("[data-skill=conversation]")).toContainText("0/0");
  expect(errors).toEqual([]);
});
