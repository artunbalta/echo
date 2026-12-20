import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (route) => route.fulfill({ json: {} }));
});

test("the half-minute film waits for play, follows the keyboard and can replay", async ({ page }) => {
  await page.goto("/echo#film", { waitUntil: "domcontentloaded" });
  const film = page.locator("[data-film]");
  const play = page.locator("[data-film-play]");
  const seek = page.locator("[data-film-seek]");
  await expect(film).toHaveAttribute("data-film", "poster");
  await expect(play).toHaveAccessibleName("Play film");
  const ready = () => play.locator("canvas").evaluate((node) => (node as HTMLCanvasElement).width);
  await expect.poll(ready).toBeGreaterThan(300);
  await play.scrollIntoViewIfNeeded();
  await expect(page.locator("#film audio")).toHaveJSProperty("currentTime", 0);
  await play.press("Enter");
  await expect(film).toHaveAttribute("data-film", "playing");
  await expect.poll(async () => Number(await seek.inputValue())).toBeGreaterThan(0.2);
  await play.press("Space");
  await expect(film).toHaveAttribute("data-film", "paused");
  await page.locator("[data-film-sound]").click();
  await expect(page.locator("#film audio")).toHaveJSProperty("muted", true);
  await seek.press("End");
  await expect(film).toHaveAttribute("data-film", "ended");
  await expect(film.locator("a")).toHaveAttribute("href", "/parcel/84dcee5ffffffff");
  await expect(play).toHaveAccessibleName("Replay");
  await play.click();
  await expect(film).toHaveAttribute("data-film", "playing");
  await page.locator("#film summary").click();
  await expect(film).toHaveAttribute("data-film", "paused");
  await expect(page.locator("#film details")).toContainText("before you choose again");
});

test("the Turkish phone film honors reduced motion with still cuts", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/echo/tr#film", { waitUntil: "domcontentloaded" });
  const film = page.locator("[data-film]");
  const play = page.locator("[data-film-play]");
  const seek = page.locator("[data-film-seek]");
  await expect(play).toHaveAccessibleName("Filmi oynat");
  await expect
    .poll(() => play.locator("canvas").evaluate((node) => (node as HTMLCanvasElement).height))
    .toBeGreaterThan(300);
  const snapshot = async (t: number) =>
    seek.evaluate((range: HTMLInputElement, t) => {
      range.value = String(t);
      range.dispatchEvent(new Event("input", { bubbles: true }));
      return document.querySelector<HTMLCanvasElement>("#film canvas")!.toDataURL();
    }, t);
  const opening = await snapshot(1.7);
  expect((await snapshot(2.7)) === opening).toBe(true);
  expect((await snapshot(8.8)) === opening).toBe(false);
  await expect(film).toHaveAttribute("data-film", "paused");
  const box = await play.boundingBox();
  expect(box!.height).toBeGreaterThan(box!.width);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});
