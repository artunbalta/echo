import { expect, test, type Page } from "@playwright/test";

const messages = (page: Page) =>
  page.route("**/api/**", async (route) => {
    const req = route.request();
    // Character availability in the landing footer, before the story.
    if (req.url().endsWith("/api/waitlist")) {
      expect(req.method()).toBe("GET");
      expect(new URL(page.url()).pathname).toBe("/echo/tr");
      return route.fulfill({ json: {} });
    }
    // A parcel is asked for by its place alone (C115).
    if (new URL(req.url()).pathname === "/api/parcel/hold") {
      expect(req.postDataJSON()).toEqual({});
      return route.fulfill({ status: 503, json: {} });
    }
    expect(new URL(req.url()).pathname).toBe("/api/steps");
    expect(Object.keys(req.postDataJSON())).toEqual(["step"]);
    return route.fulfill({ status: 204 });
  });
async function finish(page: Page) {
  for (const [i, p] of [0, 1, 1, 0].entries()) {
    await page.locator(`[data-story-scene="${i}"] [data-choice="${p}"]`).click();
  }
  await page.locator("[data-unseal]").click();
  await expect(page.locator("[data-reveal]")).toBeVisible();
}
test("Turkish mobile visitor can start without the globe, compare their own intentions and question the seal", async ({
  page,
}) => {
  await messages(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/echo/tr");
  await expect(page.locator("[data-first-play]")).toBeVisible();
  await expect(page.locator('footer a[href="/playtest"]')).toHaveCount(0);
  await page.locator("[data-first-play]").click();
  await expect(page.locator("[data-story-scene] h1")).toHaveText("Yokuş aşağı");
  await expect(page.locator("[data-self], [data-try-echo], [data-invite]")).toHaveCount(0);
  // The standalone crossing has no world handoff. Its API and storage
  // isolation are tested separately from the landing journey below.
  await page.goto("/echo/first");
  await page.locator("[data-self]").click();
  const modal = page.getByRole("dialog");
  for (const i of [0, 3, 4]) await modal.locator("button[aria-pressed]").nth(i).click();
  await modal.getByText("Tahminlerimi kilitle").click();
  await finish(page);
  await expect(page.locator("[data-reveal]")).toContainText("Kendi tahminlerin 2/3");
  await page.locator("[data-reflect]").click();
  await page.locator("[data-why]").click();
  await expect(modal.locator("blockquote")).toContainText("ağırlığı");
  await page.locator("[data-what]").click();
  await expect(modal.locator("blockquote")).toContainText("prova");
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(() => Object.keys(localStorage).filter((k) => /^echo\.(first|calls|consent)/.test(k))),
  ).toEqual([]);
  await page.reload();
  await expect(page.locator('[data-story-scene="0"]')).toBeVisible();
});

test("only an opted-in browser gets a new letter tomorrow, then the save expires", async ({ page }) => {
  await messages(page);
  const start = Date.now();
  await page.clock.setFixedTime(new Date(start));
  await page.goto("/echo/first");
  await finish(page);
  await page.locator("[data-return]").click();
  await page.locator("[data-save]").click();
  await page.locator("[data-return]").click();
  await expect(page.getByRole("dialog")).toContainText("Reopen");
  await page.keyboard.press("Escape");
  await page.clock.setFixedTime(new Date(start + 24 * 3600_000));
  await page.reload();
  await page.locator("[data-return]").click();
  await page.getByText("Give up my ticket", { exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("four choices");
  await page.reload();
  await page.locator("[data-return]").click();
  await expect(page.getByRole("dialog")).toContainText("four choices");
  await page.clock.setFixedTime(new Date(start + 8 * 24 * 3600_000));
  await page.reload();
  await expect(page.locator('[data-story-scene="0"]')).toBeVisible();
  await expect(page.locator("main [role=alert]")).toContainText("expired");
  expect(await page.evaluate(() => localStorage.getItem("echo.first.ferry.1"))).toBeNull();
});

test("a damaged local envelope fails closed", async ({ page }) => {
  await messages(page);
  await page.goto("/echo/first");
  await finish(page);
  await page.locator("[data-return]").click();
  await page.locator("[data-save]").click();
  await page.evaluate(() => {
    const key = "echo.first.ferry.1";
    const data = JSON.parse(localStorage.getItem(key)!);
    data.forecasts[0].p = 100;
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await expect(page.locator("main [role=alert]")).toContainText("verify");
  await expect(page.locator("[data-reveal]")).toHaveCount(0);
});

test("Play ends on the result, the village is a press away and the sealed letters come back in memory", async ({ page }) => {
  await page.route("**/api/**", r => r.fulfill({ json: {} }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/echo");
  await expect(page.locator('footer a[href="/playtest"]')).toHaveCount(0);
  await page.locator("[data-first-play]").click();
  await expect(page).toHaveURL(/\/first#play$/);
  await expect(page.locator("[data-story-scene]")).toBeVisible();
  await expect(page.locator("[data-self], [data-try-echo], [data-invite]")).toHaveCount(0);
  for (const [i, option] of [0, 1, 1, 0].entries()) {
    await page.locator(`[data-story-scene="${i}"] [data-choice="${option}"]`).click();
  }
  await expect(page.locator("[data-result] h1")).toContainText("1 of 3");
  await expect(page).toHaveURL(/\/first#play$/);
  await page.locator("[data-enter-village]").click();
  await expect(page).toHaveURL(/\/parcel\/84dcee5ffffffff$/, { timeout: 30000 });
  const decline = page.locator("[data-consent-no]");
  const letters = page.locator("[data-letters]");
  await expect(decline.or(letters).first()).toBeVisible({ timeout: 30000 });
  if (await decline.isVisible()) await decline.click();
  await expect(page.locator("[data-phase=ready]")).toBeVisible({ timeout: 30000 });
  await expect(letters).toBeVisible();
  if (await page.locator("[data-hud-controls-ok]").isVisible()) await page.locator("[data-hud-controls-ok]").click();
  await letters.click();
  await expect(page.locator("[data-reveal]")).toContainText("1 of 3");
  await expect(page.locator("[data-score-basis]")).toContainText("four choices");
  await expect(page.locator("[data-score-choices] li")).toHaveCount(4);
  await expect(page.locator("[data-score-choices] li").first()).toContainText("Clue");
  await page.locator('[data-receipt="2"]').click();
  await page.locator("[data-why]").click();
  await expect(page.locator("[data-effect]")).toHaveCount(3);
  await expect(page.locator("[data-decomposition]")).toContainText("34.68%");
  await page.locator("[data-what]").click();
  const trial = page.locator("[data-trial]");
  await expect(page.locator("blockquote")).toContainText("51.62%");
  await trial.getByText("Restore my choices").click();
  await expect(page.locator("blockquote")).toContainText("still make the same call");
  await trial.getByText("Help push the cart").click();
  await trial.getByText("Give up my spot").click();
  await expect(page.locator("blockquote")).toContainText("would change my call");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-reveal]")).toContainText("1 of 3");
  await expect(page.locator("[data-score-basis]")).toContainText("four choices");
  await expect(page.locator("[data-score-choices] li")).toHaveCount(4);
  await expect(page.locator("[data-score-choices] li").first()).toContainText("Clue");
  expect(await page.evaluate(() => localStorage.getItem("echo.first.ferry.1"))).toBeNull();
  await page.reload();
  await expect(page.locator('[data-story-scene="0"]')).toBeVisible();
});

test("Play keeps an existing invitation separate from a fresh private round", async ({page}) => {
  await page.route("**/api/**", route => route.fulfill({ json: {} }));
  await page.goto("/echo/first");
  await finish(page);
  await page.locator("[data-return]").click();
  await page.locator("[data-save]").click();
  const saved = () => page.evaluate(() => localStorage.getItem("echo.first.ferry.1"));
  const before = await saved();
  expect(before).toBeTruthy();
  await page.goto("/echo");
  await page.locator("[data-first-play]").click();
  await expect(page.locator('[data-story-scene="0"]')).toBeVisible();
  await page.locator('[data-choice="1"]').click();
  await expect(page.locator('[data-story-scene="1"]')).toBeVisible();
  expect(await saved()).toEqual(before);
});
