import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const village = "/parcel/84dcee5ffffffff?look=1";
const key = "echo.village.memory.v1.guest";

test("two visits on Research plays inline and opens the private village panel", async ({ page }) => {
  test.setTimeout(100000);
  await page.route("**/api/**", (r) => r.fulfill({ json: {} }));
  await page.goto("/bench");
  const film = page.locator("video[data-two-visits]");
  await expect(film).toHaveAttribute("playsinline", "");
  await expect(film).toHaveAttribute("controls", "");
  await expect(film).toHaveAttribute("preload", "none");
  expect(
    await film.evaluate(async (node: HTMLVideoElement) => {
      await node.play();
      node.pause();
      return node.duration;
    }),
  ).toBeCloseTo(20);
  await expect(page.locator("#twin-audit")).toBeVisible();
  await expect(page.locator('a[href$="#your-echo"]')).toBeVisible();
});
test("a guest can return, review a real object choice and continue beyond six without counting an Echo action", async ({
  page,
}) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (r) => r.fulfill({ json: {} }));
  await page.addInitScript(() => {
    Date.now = () => Date.parse("2026-12-18T00:05:20Z");
    localStorage.setItem("echo.controls.seen", "1");
    localStorage.setItem("echo.lang", "en");
  });
  const record = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), key);
  const panel = page.locator("[data-visit-echo]");
  const close = async () => {
    await page.keyboard.press("Escape");
    await expect(panel).toBeVisible();
  };
  await page.goto(village + "#your-echo", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-enable-memory]")).toBeVisible({ timeout: 70000 });
  expect(await record()).toBeNull();
  await page.locator("[data-enable-memory]").tap();
  await close();
  await page.locator("[data-action=examine]").tap();
  const gesture = page.locator("[data-echo-act=examine]");
  await expect(gesture).toBeVisible({ timeout: 12000 });
  const before = await record();
  expect(before.actions).toHaveLength(1);
  await gesture.tap();
  await expect(page.locator("[data-acting=examine]")).toBeVisible();
  await expect(gesture).toBeVisible({ timeout: 12000 });
  expect(await record()).toEqual(before);
  await panel.tap();
  await page.locator("[data-visit-note]").tap();
  for (let i = 0; i < 7; i++) {
    await expect(page.locator("[data-visit-conversation]")).toHaveAttribute("data-visit-conversation", String(i));
    if (i === 0) await page.waitForTimeout(500); // A human-paced reply clears the accidental tap cutoff.
    await page.locator('[data-visit-choice="0"]').tap();
    await page.locator("[data-visit-next]").tap();
  }
  expect((await record()).log).toHaveLength(7);
  expect((await record()).log[0].band).toBeDefined();
  expect((await record()).log[0].forecast.trial.local).toBeUndefined();
  expect((await record()).log[1].forecast.trial.local).toBeDefined();
  await page.reload({ waitUntil: "domcontentloaded" });
  await panel.waitFor({ timeout: 60000 });
  await panel.tap();
  await expect(page.locator("[data-memory-count]")).toContainText("Welcome back");
  await expect(page.locator("[data-context-count]")).toContainText("Timed replies");
  await expect(page.locator("[data-context-loss]")).toContainText("Lower is better");
  await page.locator("[data-visit-note]").tap();
  await expect(page.locator("[data-visit-conversation]")).toContainText("He trusts you now");
  await page.getByText("Review predictions").tap();
  await page.locator("[data-companion-toggle]").tap();
  await expect(panel).toBeVisible();
  await page.locator("[data-action=examine]").tap();
  await expect(gesture).toBeVisible({ timeout: 12000 });
  await panel.tap();
  await expect(page.locator("[data-action-score]")).toContainText("1/1");
  await page.locator("[data-manage-memory] summary").tap();
  await page.locator("[data-ignore-action]").first().tap();
  await page.locator("[data-clear-context]").tap();
  await expect(page.locator("[data-enable-context]")).toBeVisible();
  const erased = await record();
  expect(erased.areas).toBeUndefined();
  expect(erased.log[0].band).toBeUndefined();
  expect(erased.log).toHaveLength(7);
  await page.locator("[data-forget-memory]").tap();
  await page.locator("[data-confirm-forget]").tap();
  expect(await record()).toBeNull();
  await close();
  await expect(gesture).toHaveCount(0);
  expect(errors).toEqual([]);
});
