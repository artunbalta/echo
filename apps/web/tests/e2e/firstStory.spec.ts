import { expect, test, type Page } from "@playwright/test";

const messages = (page: Page) =>
  page.route("**/api/**", async (route) => {
    const req = route.request();
    // Character availability in the landing footer, before the story.
    if (req.url().endsWith("/api/waitlist")) {
      expect(req.method()).toBe("GET");
      expect(new URL(page.url()).pathname).toBe("/tr");
      return route.fulfill({ json: {} });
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
  await page.goto("/tr");
  await expect(page.locator("[data-first-play]")).toBeVisible();
  await page.locator("[data-first-play]").click();
  await expect(page.locator("[data-story-scene] h1")).toHaveText("Yokuş aşağı");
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
  await page.goto("/first");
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
  await page.goto("/first");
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
