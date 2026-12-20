/**
 * It really sees, in a real browser (C117, C118, C119): what the tests under Node hold with fake clocks and fake
 * stores, held once more on the page that ships, with the worker, the browser's own store and a screen that draws.
 *
 * What is asserted is the owner's list, and the numbers are printed so they can be written down:
 *   - before a yes not one tick is made, and nothing is opened on the device;
 *   - a minute of standing still is six hundred ticks, give or take five, and the record holds every one of them;
 *   - after a reload the same point goes on, with no tick of it lost;
 *   - the walk drawn from the record is the walk that was walked, and the file saved from it holds it whole;
 *   - while the echo plays the point does not move, and the body does;
 *   - a no leaves nothing at all.
 *
 * One browser and one visit for all of it, in order, because that is what a person is. The cards may be on or off.
 *
 * Run:  cd apps/web && npx playwright test tests/e2e/brain.spec.ts --project=chromium
 */
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

import { openWalk } from "@echo/brain";
import { OPEN_VILLAGE_PATH } from "../../src/lib/openVillage";

/** What development puts on the window for exactly this (`ParcelCanvas.tsx`, `components/replay`). */
interface Handle {
  __brain: {
    brain: { state: string; report: { ticks: number } | null; hash(): Promise<{ hash: string; ticks: number } | null>; tick(): void };
    sense: { ticks: number; senser: { body: { t: number; x: number; y: number; heading: number } } };
  };
  __truth: [number, number, number, number][];
  __replay: { n: number; t: ArrayLike<number>; x: ArrayLike<number>; y: ArrayLike<number>; body: ArrayLike<number>; holes: number[]; walkedM: number };
}

async function ready(page: Page): Promise<void> {
  await page.locator("[data-phase='ready']").waitFor({ timeout: 180_000 });
  await page.waitForFunction(() => !!(window as unknown as Handle).__brain, null, { timeout: 30_000 });
}
const ticks = (page: Page) => page.evaluate(() => (window as unknown as Handle).__brain.sense.ticks);
const hash = (page: Page) => page.evaluate(() => (window as unknown as Handle).__brain.brain.hash());
const state = (page: Page) => page.evaluate(() => (window as unknown as Handle).__brain.brain.state);
const stores = (page: Page) => page.evaluate(() => indexedDB.databases().then((d) => d.map((x) => x.name).filter((n) => n?.startsWith("echo."))));
/** Everything is written when the page goes out of sight; a script cannot hide a page, so it says so. */
const hide = async (page: Page) => {
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await page.waitForTimeout(1000);
};

test("from before a yes to after a no, in one visit", async ({ page }) => {
  test.setTimeout(420_000);
  await page.goto(OPEN_VILLAGE_PATH, { waitUntil: "domcontentloaded" });
  await ready(page);

  // ── not before a yes ──
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(2500);
  await page.keyboard.up("KeyW");
  expect(await state(page)).toBe("asking");
  expect(await ticks(page), "somebody who had said nothing yet was sensed").toBe(0);
  expect(await stores(page), "something was opened on their device").toEqual([]);

  // ── a minute of nothing ──
  await page.locator("[data-consent-yes]").click();
  await page.waitForFunction(() => ((window as unknown as Handle).__brain.brain.report?.ticks ?? 0) > 5, null, { timeout: 60_000 });
  const still = await page.evaluate(async () => {
    const { sense } = (window as unknown as Handle).__brain, t0 = performance.now(), n0 = sense.ticks;
    await new Promise((ok) => setTimeout(ok, 60_000));
    return { ticks: sense.ticks - n0, seconds: (performance.now() - t0) / 1000 };
  });
  console.log(`[brain] ${still.ticks} ticks in ${still.seconds.toFixed(2)} s of standing still`);
  expect(Math.abs(still.ticks - still.seconds * 10)).toBeLessThanOrEqual(5);

  // ── a walk, with where the body really was written down beside it ──
  await page.evaluate(() => {
    const h = window as unknown as Handle, { brain, sense } = h.__brain, b = sense.senser.body, tick = brain.tick.bind(brain);
    h.__truth = [];
    brain.tick = () => (h.__truth.push([b.t, b.x, b.y, b.heading]), tick());
  });
  for (const key of ["KeyW", "KeyD", "KeyW", "KeyA", "KeyS", "KeyW"]) {
    await page.keyboard.down(key);
    await page.waitForTimeout(1800);
    await page.keyboard.up(key);
    await page.waitForTimeout(500);
  }

  // ── the echo has the body ──
  const from = await page.evaluate(() => ({ ...(window as unknown as Handle).__brain.sense.senser.body }));
  await page.locator("[data-let-it-play]").click();
  expect(await state(page)).toBe("echo");
  // what they did in their last second is still theirs to teach
  await page.waitForTimeout(3000);
  const before = await hash(page);
  // it goes somewhere: not at once, perhaps, for whoever it learned from stood for a minute
  await expect
    .poll(() => page.evaluate((f) => Math.hypot((window as unknown as Handle).__brain.sense.senser.body.x - f.x, (window as unknown as Handle).__brain.sense.senser.body.y - f.y), from), { timeout: 60_000, message: "the body never moved" })
    .toBeGreaterThan(1);
  await page.waitForTimeout(5000);
  expect(await hash(page), "it learned from itself").toEqual(before);
  await page.keyboard.down("KeyS");
  await page.waitForTimeout(150);
  expect(await state(page), "a key of theirs did not have the body back").toBe("learning");
  await page.keyboard.up("KeyS");
  await page.waitForTimeout(1500);

  // ── the same point after a reload ──
  // what there is when it goes out of sight; what a script does after that is nobody's last second
  const left = await hash(page), truth = await page.evaluate(() => (window as unknown as Handle).__truth.slice());
  await hide(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await ready(page);
  await page.waitForFunction(() => (window as unknown as Handle).__brain.brain.report !== null, null, { timeout: 60_000 });
  const back = await hash(page);
  console.log(`[brain] ${left!.ticks} ticks learned before the reload, ${back!.ticks} a moment after it`);
  expect(back!.ticks).toBeGreaterThanOrEqual(left!.ticks);
  expect(back!.ticks - left!.ticks, "it began again").toBeLessThan(200);

  // ── the record, drawn ──
  // (Safari ends the worker with the page: what the second visit had not written down yet, at most twenty seconds, goes)
  await hide(page);
  await page.goto("/walk", { waitUntil: "domcontentloaded" });
  await page.locator("select option").nth(1).waitFor({ state: "attached", timeout: 60_000 });
  // the visit before the reload
  const ids = await page.locator("select option").evaluateAll((all) => all.map((o) => (o as HTMLOptionElement).value));
  await page.locator("select").selectOption(ids[1]!);
  await page.waitForFunction((n) => ((window as unknown as Handle).__replay?.n ?? 0) >= n, truth.length, { timeout: 60_000 });
  const drawn = await page.evaluate((truth) => {
    const r = (window as unknown as Handle).__replay, at = new Map(Array.from(r.t, (t, i) => [Math.round(t * 10), i]));
    const f = truth.find((p) => at.has(Math.round(p[0] * 10)))!, i0 = at.get(Math.round(f[0] * 10))!, turn = r.body[i0]! - f[3], c = Math.cos(turn), s = Math.sin(turn);
    let worst = 0, n = 0;
    for (const [t, x, y] of truth) {
      const i = at.get(Math.round(t * 10));
      if (i === undefined) continue;
      const dx = x - f[1], dy = y - f[2];
      worst = Math.max(worst, Math.hypot(dx * c - dy * s + r.x[i0]! - r.x[i]!, dx * s + dy * c + r.y[i0]! - r.y[i]!));
      n++;
    }
    return { n, of: truth.length, worst, walked: r.walkedM, holes: r.holes.length };
  }, truth);
  console.log(`[brain] ${drawn.walked.toFixed(0)} m drawn again from the record, ${(drawn.worst * 100).toFixed(1)} cm off at most over ${drawn.n} ticks, ${drawn.holes} holes`);
  expect(drawn.n, "ticks are missing from the record").toBeGreaterThanOrEqual(drawn.of - 2);
  expect(drawn.worst, "the walk in the record is not the walk that was walked").toBeLessThan(0.1);

  // ── and theirs to give ──
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator('[data-save="1"]').click()]);
  expect(file.suggestedFilename()).toMatch(/^1-\d{4}-\d\d-\d\d\.walk$/);
  const bytes = readFileSync(await file.path()), { about, parts } = openWalk(bytes);
  console.log(`[brain] ${file.suggestedFilename()}: ${about.sessions.length} sittings, ${about.sessions.reduce((n, x) => n + x.ticks, 0)} ticks, ${(bytes.length / 1e6).toFixed(1)} MB`);
  expect(about.sessions.length).toBe(2);
  expect(parts[0]!.byteLength / 400, "the file does not hold the walk that was drawn").toBe(await page.evaluate(() => (window as unknown as Handle).__replay.n));
  expect(bytes.includes("84dcee5ffffffff"), "the village's own number is in the file").toBe(false);

  // ── a no ──
  await page.goto(OPEN_VILLAGE_PATH, { waitUntil: "domcontentloaded" });
  await ready(page);
  await page.waitForFunction(() => (window as unknown as Handle).__brain.brain.report !== null, null, { timeout: 60_000 });
  await page.locator("[data-live-gauge]").click();
  await page.locator('[data-learning-do="forget"]').click();
  await page.locator('[data-learning-do="forget-yes"]').click();
  await expect.poll(() => stores(page), { timeout: 10_000, message: "something is still on the device" }).toEqual([]);
  const then = await ticks(page);
  await page.waitForTimeout(2000);
  expect(await ticks(page), "it went on sensing after they said forget me").toBe(then);
  expect(await state(page)).toBe("off");
  await page.goto("/walk", { waitUntil: "domcontentloaded" });
  await page.locator('[data-replay="empty"]').waitFor({ timeout: 60_000 });
  expect(await stores(page), "looking for the record made one").toEqual([]);
});
