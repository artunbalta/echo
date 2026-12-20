/**
 * "Which one is you?" in a real browser, from the button in the world to a friend's answer, on to a second person's echo in
 * the invented one's place, and back.
 *
 * Everybody here is invented (`@echo/sim`): the one it is about (seed 35) and the friend who plays too (seed 36) have
 * played ten minutes each before a page is opened, and are put where the village keeps a point. The other friends are
 * browsers with nothing in them. What is held:
 *   - below ten minutes the button says what is wanting, and so does the page;
 *   - the link is made, is short enough for a message and holds the whole test;
 *   - the friend sees two walks that run, presses one, and is told the truth;
 *   - no request of theirs carries the test, none is anything but a GET, and nothing is left on their device;
 *   - a friend who plays too can put their own echo in the invented one's place; the first one's walk is the one that
 *     came, and whoever is asked then is told that both are real;
 *   - the lines they send back are counted once each, the two kinds apart, and two people never without the bound.
 *
 * Run:  cd apps/web && npx playwright test tests/e2e/which.spec.ts --project=chromium
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

import { Live, newTick, pack, PACKED, rng, type Weights } from "@echo/brain";
import { invent, openVillage } from "@echo/sim";
import { OPEN_VILLAGE, OPEN_VILLAGE_PATH } from "../../src/lib/openVillage";
import { lineOf, unpack } from "../../src/lib/which/link";

interface Handle {
  __brain: { brain: { state: string; report: { ticks: number } | null } };
}

/** Ten minutes of somebody invented, as the village would have kept them. */
function tenMinutes(who: number) {
  const weights = JSON.parse(readFileSync(join(__dirname, "../../public/brain/v1.json"), "utf8")) as Weights;
  const village = openVillage({ cell: OPEN_VILLAGE, day: 12500, hour: 10, seed: "which-spec" }), body = village.body({ ref: "body:me" }), hand = invent(who).in(body, 1);
  const live = new Live({ weights, rand: rng(1) }), bytes = new Uint8Array(PACKED), view = new DataView(bytes.buffer), row = newTick();
  for (let i = 0; i < 6100; i++) village.tick(), body.sense(row), pack(row, view, 0), live.tick(view, 0), hand.tick(row);
  return { net: live.net.version, ticks: live.point.seen, data: Buffer.from(live.save()).toString("base64") };
}

async function enter(page: Page): Promise<void> {
  await page.goto(OPEN_VILLAGE_PATH, { waitUntil: "domcontentloaded" });
  await page.locator("[data-phase='ready']").waitFor({ timeout: 180_000 });
}
const seen = (page: Page) => page.evaluate(() => (window as unknown as Handle).__brain?.brain.report?.ticks ?? 0);
/** Puts somebody where a yes and ten minutes of play would have left them; on a page of the village's. */
async function put(page: Page, who: ReturnType<typeof tenMinutes>): Promise<void> {
  await page.evaluate(async ({ net, ticks, data }) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
    await new Promise<void>((ok, no) => {
      const o = indexedDB.open("echo.brain");
      o.onerror = () => no(o.error);
      o.onsuccess = () => {
        const t = o.result.transaction("kept", "readwrite");
        t.objectStore("kept").put({ at: Date.now(), net, ticks, data: bytes }, "point");
        t.oncomplete = () => (o.result.close(), ok());
        t.onerror = () => no(t.error);
      };
    });
  }, who);
}
/** Says yes in the world, which is what makes the record there is to put somebody into. */
async function sayYes(page: Page): Promise<void> {
  await enter(page);
  await page.locator("[data-consent-yes]").click();
  await expect.poll(() => seen(page), { timeout: 60_000 }).toBeGreaterThan(5);
}
/** What the two drawings look like now. */
const drawn = (page: Page) => page.locator("[data-which-one] canvas").evaluateAll((all) => all.map((c) => (c as HTMLCanvasElement).toDataURL()));

test("from the button in the world to a friend's answer, and back", async ({ page, context, browser }) => {
  test.setTimeout(300_000);
  const somebody = tenMinutes(35);
  expect(somebody.ticks).toBeGreaterThanOrEqual(6000);

  // ── too little of them ──
  await sayYes(page);
  await page.locator("[data-live-gauge]").click();
  const ask = page.locator('[data-learning-do="which"]');
  await expect(ask).toBeDisabled();
  await expect(ask).toHaveText("Ask a friend which one is you: in 10 min of play");
  await page.goto("/which", { waitUntil: "domcontentloaded" });
  await page.locator('[data-which="early"]').waitFor();
  await expect(page.locator("[data-which-why]")).toContainText("needs ten. Play 10 more");
  await expect(page.locator("[data-which-make]")).toHaveCount(0);

  // ── ten minutes of them ──
  await put(page, somebody);
  await enter(page);
  await expect.poll(() => seen(page), { timeout: 60_000 }).toBeGreaterThanOrEqual(6000);
  await page.locator("[data-live-gauge]").click();
  await expect(ask).toHaveText("Ask a friend which one is you");
  const [maker] = await Promise.all([context.waitForEvent("page"), ask.click()]);
  await maker.locator('[data-which="ready"]').waitFor({ timeout: 60_000 });
  await maker.locator("[data-which-name]").fill("Deniz");
  await maker.locator("[data-which-make]").click();
  const field = maker.locator("[data-which-link]");
  await field.waitFor({ timeout: 60_000 });
  const link = await field.inputValue(), hash = new URL(link).hash.slice(1), which = unpack(hash)!;
  console.log(`[which] ${link.length} characters, seed ${which.seed.toString(16)}, ${which.hour} o'clock`);
  expect(link.length).toBeLessThan(6000);
  expect(which.name).toBe("Deniz");
  expect(new URL(link).pathname + new URL(link).search, "something of it is before the #").toBe("/which");

  // ── the friend ──
  const other = await browser.newContext(), friend = await other.newPage(), asked: string[] = [];
  friend.on("request", (r) => asked.push(`${r.method()} ${r.url()} ${r.postData() ?? ""} ${JSON.stringify(r.headers())}`));
  await friend.goto(link, { waitUntil: "domcontentloaded" });
  await friend.locator('[data-which="asking"]').waitFor({ timeout: 60_000 });
  await expect(friend.locator("h1")).toHaveText("One of these two walks like Deniz. Which one?");
  await expect(friend.locator("[data-which-line]")).toHaveCount(0);
  await friend.waitForTimeout(3000);
  const early = await drawn(friend);
  await friend.waitForTimeout(6000);
  const late = await drawn(friend);
  expect(early.length).toBe(2);
  expect(early[0] !== late[0] && early[1] !== late[1], "one of the two stands still").toBe(true);
  expect(late[0]).not.toBe(late[1]);

  await friend.locator(`[data-which-one="${which.mine}"]`).click();
  await friend.locator('[data-which="answered"]').waitFor();
  await expect(friend.locator("[data-which-said]")).toHaveAttribute("data-which-said", "right");
  await expect(friend.locator(`[data-which-one="${which.mine}"] span`)).toHaveText("Deniz");
  await expect(friend.locator(`[data-which-one="${1 - which.mine}"] span`)).toHaveText("somebody invented");
  await expect(friend.locator("[data-which-enter]")).toHaveAttribute("href", OPEN_VILLAGE_PATH);
  const line = (await friend.locator("[data-which-line]").textContent())!;
  expect(line.startsWith(lineOf(true, which, 0).slice(0, -4)), line).toBe(true);
  await expect(friend.locator('[data-which-instead="early"]')).toContainText("Play ten minutes there");

  // ── and nothing of it anywhere else ──
  for (const part of [hash.slice(0, 24), hash.slice(1000, 1024), hash.slice(-24), "Deniz"]) expect(asked.filter((a) => a.includes(part)), "a server was sent the test").toEqual([]);
  expect(asked.filter((a) => !a.startsWith("GET ")), "something was sent").toEqual([]);
  expect(await friend.evaluate(async () => [Object.keys(localStorage), Object.keys(sessionStorage), document.cookie, (await indexedDB.databases()).map((d) => d.name)]), "something was left on their device").toEqual([[], [], "", []]);

  // ── a wrong one, and a link that was cut ──
  await friend.reload();
  await friend.locator(`[data-which-one="${1 - which.mine}"]`).click();
  await expect(friend.locator("[data-which-said]")).toHaveAttribute("data-which-said", "wrong");
  const wrong = (await friend.locator("[data-which-line]").textContent())!;
  await friend.goto("about:blank");
  await friend.goto(link.slice(0, -40), { waitUntil: "domcontentloaded" });
  await friend.locator("[data-which-broken]").waitFor({ timeout: 60_000 });
  await other.close();

  // ── whoever it is about cannot stand against themselves ──
  const again = await context.newPage();
  await again.goto(link, { waitUntil: "domcontentloaded" });
  await again.locator('[data-which-one="0"]').click();
  await again.locator("[data-which-put]").click();
  await again.locator('[data-which-failed="same"]').waitFor({ timeout: 60_000 });
  await again.close();

  // ── a friend who plays too: two real people ──
  const c2 = await browser.newContext(), plays = await c2.newPage();
  await sayYes(plays);
  await plays.goto("/which", { waitUntil: "domcontentloaded" });
  await plays.locator('[data-which="early"]').waitFor();
  await put(plays, tenMinutes(36));
  const sent: string[] = [];
  plays.on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await plays.goto(link, { waitUntil: "domcontentloaded" });
  await plays.locator('[data-which-one="0"]').click();
  await plays.locator("[data-which-put]").click();
  const passed = plays.locator("[data-which-link]");
  await passed.waitFor({ timeout: 60_000 });
  await expect(plays.locator('[data-which-instead="made"]')).toContainText("Send this to somebody else who knows Deniz");
  const on = await passed.inputValue(), two = unpack(new URL(on).hash.slice(1))!;
  expect([two.real, two.name, two.seed, two.hour]).toEqual([true, "Deniz", which.seed, which.hour]);
  expect([...two.walks[two.mine].x], "the first one's walk is not the one that came").toEqual([...which.walks[which.mine].x]);
  expect([...two.walks[1 - two.mine]!.x], "the invented one is still there").not.toEqual([...which.walks[1 - which.mine]!.x]);
  expect(on.length).toBeLessThan(6000);
  expect(sent.filter((a) => !a.startsWith("GET ") || a.includes(new URL(on).hash.slice(1, 25)) || a.includes("Deniz")), "something left their browser").toEqual([]);
  await c2.close();

  const c3 = await browser.newContext(), third = await c3.newPage();
  await third.goto(on, { waitUntil: "domcontentloaded" });
  await expect(third.locator("h1")).toHaveText("One of these two walks like Deniz. Which one?", { timeout: 60_000 });
  await expect(third.locator("[data-which-kind]")).toHaveAttribute("data-which-kind", "real");
  await expect(third.locator("[data-which-kind]")).toContainText("two real people");
  await third.locator(`[data-which-one="${two.mine}"]`).click();
  await expect(third.locator("[data-which-said]")).toHaveAttribute("data-which-said", "right");
  await expect(third.locator(`[data-which-one="${1 - two.mine}"] span`)).toHaveText("somebody else");
  await expect(third.locator("main")).toContainText("The other one is somebody real too.");
  await expect(third.locator("main")).not.toContainText("invented");
  await expect(third.locator("[data-which-instead]")).toHaveCount(0);
  const real = (await third.locator("[data-which-line]").textContent())!;
  expect(real.startsWith("which, both real: 1 of 1 right, seed "), real).toBe(true);
  await c3.close();

  // ── what came back ──
  await maker.locator("[data-which-lines]").fill(`${line}\nand again: ${line}\n${wrong}\n${real}\n${real}`);
  const game = maker.locator("[data-which-count]"), people = maker.locator("[data-which-count-real]");
  await expect(game).toHaveAttribute("data-which-count", "1/2");
  await expect(game).toContainText("By luck it would be half");
  await expect(game).toContainText("That is a game");
  await expect(people).toHaveAttribute("data-which-count-real", "1/1");
  await expect(people).toContainText("at least 5% would be right (95% sure, one-sided)");
});
