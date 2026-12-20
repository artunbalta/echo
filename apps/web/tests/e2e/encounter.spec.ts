import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { PlanetWorld } from "../../src/game/world/PlanetWorld";
import type { MomentsLayer } from "../../src/game/world/momentsLayer";
import type { PlayerLayer } from "../../src/game/world/playerLayer";

const village = "/parcel/84dcee5ffffffff";

test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000);
  await page.route("**/api/**", (route) => route.fulfill({ json: {} }));
});

test("the two silhouettes use a single canvas, the unsaved rehearsal leaves no choice behind", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("echo.consent", JSON.stringify({ telemetry: false }));
    localStorage.setItem("echo.controls.seen", "1");
    localStorage.setItem("echo.lang", "en");
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.text().includes("Shader Error")) errors.push(m.text());
  });
  await page.goto(village + "#meet-your-echo", { waitUntil: "domcontentloaded" });
  const encounter = page.locator("[data-encounter]");
  await expect(encounter).toBeVisible({ timeout: 90_000 });
  await expect(encounter).toHaveAttribute("data-portrait", "portrait");
  await expect(page.locator("[data-phase] canvas")).toHaveCount(1);
  const position = () =>
    page.evaluate(() => {
      const w = (window as unknown as { __world: PlanetWorld }).__world;
      const p = w.context().layer<PlayerLayer>("player")!;
      return p.position();
    });
  const before = await position();
  await page.keyboard.down("w");
  await page.locator("[data-rehearse]").click();
  await page.locator("[data-response=act]").click();
  await expect(encounter).toHaveAttribute("data-encounter", "predict");
  await page.locator("[data-response=on]").click();
  await expect(encounter).toHaveAttribute("data-encounter", "result");
  await page.keyboard.up("w");
  expect(await position()).toEqual(before);
  await page.keyboard.press("Escape");
  await expect(encounter).toHaveCount(0);
  await page.keyboard.down("w");
  await expect.poll(position).not.toEqual(before);
  await page.keyboard.up("w");
  expect(await page.evaluate(() => localStorage.getItem("echo.calls"))).toBeNull();
  await page.evaluate(() => {
    const w = (window as unknown as { __world: PlanetWorld }).__world;
    const moments = w.context().layer<MomentsLayer>("moments")!;
    const pause = moments.pauseForPortrait.bind(moments);
    moments.pauseForPortrait = (on: boolean) => {
      document.body.dataset.momentsPaused = String(on);
      pause(on);
    };
    window.dispatchEvent(new CustomEvent("echo:talking", { detail: true }));
  });
  await expect(page.locator("[data-meet-echo]")).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("echo:talking", { detail: false })));
  await page.locator("[data-meet-echo]").click();
  await expect(encounter).toHaveAttribute("data-encounter", "hello");
  await expect(page.locator("body")).toHaveAttribute("data-moments-paused", "true");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(encounter).toHaveCount(0);
  await expect(page.locator("body")).toHaveAttribute("data-moments-paused", "false");
  expect(errors).toEqual([]);
});

test("an opened memory can be questioned, excluded and reinstated on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const book = execFileSync(process.execPath, ["--import", "tsx", path.join(__dirname, "envelopeBook.mts")], {
    cwd: path.join(__dirname, "../.."),
    encoding: "utf8",
  });
  await page.addInitScript((raw) => {
    localStorage.setItem("echo.consent", JSON.stringify({ telemetry: true }));
    localStorage.setItem("echo.controls.seen", "1");
    localStorage.setItem("echo.lang", "tr");
    localStorage.setItem("echo.calls", raw);
  }, book);
  await page.goto(village, { waitUntil: "domcontentloaded" });
  await page.locator("[data-phase=ready]").waitFor({ timeout: 90_000 });
  await page.locator("[data-envelopes-chip]").click();
  await page.locator("[data-envelopes-encounter]").click();
  await page.locator("[data-recall]").click();
  await page.locator("[data-memory-why]").click();
  await page.locator("[data-encounter] summary").click();
  await expect(page.locator("[data-counterfactual]")).toHaveCount(2);
  const change = page.locator("[data-memory-learning]");
  await change.click();
  await expect(change).toHaveAttribute("data-memory-learning", "off");
  await expect(page.locator("[data-counterfactual=skipping]")).toHaveAttribute("aria-current", "true");
  await change.click();
  await expect(change).toHaveAttribute("data-memory-learning", "on");
  await page.locator("[data-encounter-close]").click();
  await expect(page.locator("[data-encounter]")).toHaveCount(0);
});

test("a missing hiker and reduced motion yield a working distant silhouette encounter", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("echo.consent", JSON.stringify({ telemetry: false }));
    localStorage.setItem("echo.controls.seen", "1");
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/world/game-hiker.glb", (route) => route.abort());
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.text().includes("Shader Error")) errors.push(m.text());
  });
  await page.goto(village + "#meet-your-echo", { waitUntil: "domcontentloaded" });
  const scene = page.locator("[data-encounter]");
  await expect(scene).toHaveAttribute("data-portrait", "eclipse", { timeout: 90_000 });
  await page.locator("[data-rehearse]").click();
  await page.locator("[data-response=act]").click();
  await expect(scene).toHaveAttribute("data-encounter", "predict");
  await page.keyboard.press("Escape");
  await expect(scene).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a guest can rehearse, resume the visit and return after time runs out", async ({page}) => {
  await page.addInitScript(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() + Number(document.body?.dataset.elapsed ?? 0);
  });
  await page.goto(village + "?look=1#meet-your-echo", {waitUntil:"domcontentloaded"});
  const meeting = page.locator("[data-encounter]");
  await expect(meeting).toBeVisible({timeout:90000});
  await expect(page.locator("[data-recall]")).toHaveCount(0);
  await page.evaluate(() => {document.body.dataset.elapsed="45000"});
  await page.locator("[data-rehearse]").click();
  await page.locator("[data-response=act]").click();
  await expect(meeting).toHaveAttribute("data-encounter", "predict");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-preview-left]")).toBeVisible();
  await page.locator("[data-meet-echo]").click();
  await expect(meeting).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-preview-left]")).toBeVisible();
  await page.evaluate(() => {document.body.dataset.elapsed="90000"});
  await expect(page.locator("[data-preview-gate]")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator('[data-preview-gate] input[type="email"]')).toBeInViewport();
  await expect(page.locator('[data-preview-gate] input:visible')).toHaveCount(1);
  await page.locator("[data-preview-gate] [data-try-echo]").click();
  await expect(meeting).toBeVisible({timeout:90000});
  expect(await page.evaluate(() => localStorage.getItem("echo.calls"))).toBeNull();
});
