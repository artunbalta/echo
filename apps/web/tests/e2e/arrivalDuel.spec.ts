import { test, expect, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (r) => r.fulfill({ json: {} }));
  await page.addInitScript(() => localStorage.setItem("echo.lang", "en"));
});
async function play(page: Page) {
  for (const [i, v] of [0, 1, 1, 0].entries())
    await page.locator(`[data-story-scene="${i}"] [data-choice="${v}"]`).click();
}
async function guest(page: Page) {
  await page.locator("[data-local-begin]").click();
  await expect(page.locator("[data-local-room=predict]")).toBeVisible();
  await expect(page.locator("[data-local-room] [data-score]")).toHaveCount(0);
  for (const [i, v] of [1, 0, 0].entries())
    await page.locator(`[data-duel-scene="${i}"] [data-predict="${v}"]`).click();
  await page.locator("[data-seal-letter]").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-local-room=return]")).toBeVisible();
  await page.locator("[data-local-return]").click();
}
async function result(page: Page) {
  await expect(page.locator("[data-local-room=compare] [data-score=friend] strong")).toHaveText("2 / 3");
  await expect(page.locator("[data-local-room] [data-score=echo] strong")).toHaveText("1 / 3");
  await page.locator("[data-local-close]").click();
  await expect(page.locator("[data-reading]")).toContainText("two minutes");
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("echo.first")))).toEqual(
    [],
  );
}

test("a friend can go first without leaving guesses in storage", async ({ page }) => {
  await page.goto("/first#invite");
  await page.locator("[data-pass-now]").click();
  await guest(page);
  await expect(page.locator("[data-score]")).toHaveCount(0);
  await play(page);
  await page.locator("[data-unseal]").click();
  await result(page);
  await page.reload();
  await expect(page.locator('[data-story-scene="0"]')).toBeVisible();
});

test("the arrival opens a private challenge with the same crossing on mobile", async ({ page }) => {
  test.setTimeout(75000);
  await page.goto("/first#play");
  await play(page);
  await expect(page).toHaveURL(/\/parcel\/84dcee5ffffffff$/, { timeout: 30000 });
  const decline = page.locator("[data-consent-no]");
  await expect(decline.or(page.locator("[data-letters]")).first()).toBeVisible({ timeout: 30000 });
  if (await decline.isVisible()) await decline.click();
  await expect(page.locator("[data-phase=ready]")).toBeVisible({ timeout: 30000 });
  const controls = page.locator("[data-hud-controls-ok]");
  if (await controls.isVisible()) await controls.click();
  await expect(page.locator("[data-arrival]")).toContainText("1 of 3", { timeout: 14000 });
  await expect(page.locator("[data-arrival] [data-score-basis]")).toContainText("four choices");
  const timer = page.locator("[data-preview-left]");
  if (await timer.isVisible()) {
    const clock = (await timer.boundingBox())!;
    const note = (await page.locator("[data-arrival]").boundingBox())!;
    expect(note.y).toBeGreaterThanOrEqual(clock.y + clock.height);
  }
  await page.locator("[data-arrival-compare]").click();
  await page.locator("[data-pass-now]").click();
  await page.locator("[data-local-begin]").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-local-room=cancel]")).toBeVisible();
  await page.locator("[data-local-return]").click();
  await page.locator("[data-pass-direct]").click();
  await guest(page);
  await result(page);
});

test("a two-person pilot needs both permissions, keeps the regular save intact and reports no scores", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/**", (r) => {
    calls.push(r.request().url());
    return r.fulfill({ json: {} });
  });
  await page.addInitScript(() => localStorage.setItem("echo.first.ferry.1", "existing"));
  await page.goto("/playtest/pair");
  const start = page.locator("[data-pair-start]");
  await page.locator("#pair-player").check();
  await expect(start).toBeDisabled();
  await page.locator("#pair-friend").check();
  await start.click();
  await guest(page);
  await play(page);
  await page.locator("[data-unseal]").click();
  await expect(page.locator("[data-local-room=compare] [data-score=friend] strong")).toHaveText("2 / 3");
  await expect(page.locator("[data-score-card]")).toHaveCount(0);
  await page.locator("[data-local-close]").click();
  await page.locator("[data-end-test]").click();
  await page.getByRole("button", { name: "Passing the phone" }).click();
  await expect(page.locator("[data-pair-report]")).toHaveText(
    /^ECHO · Pair playtest 1\s+Phone returned with guesses: \d+ s\s+Comparison opened: \d+ s\s+Hardest part: Passing the phone$/,
  );
  await expect(page.locator("[data-pair-copy]")).toBeDisabled();
  await page.locator("#pair-share").check();
  await expect(page.locator("[data-pair-copy]")).toBeEnabled();
  await page.locator("[data-pair-clear]").click();
  await expect(page.locator("[data-pair-report]")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("echo.first.ferry.1"))).toBe("existing");
  expect(calls).toEqual([]);
});
