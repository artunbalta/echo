/**
 * Nobody is left standing with nothing learned (C118). Between a yes and the first thing learned lie the worker's code
 * and the network's file. The first visit to a server that was busy with something else once waited a minute for them
 * and said nothing about it; here each of the two fails once, or never answers, in a real browser, and each time it
 * comes to learning by itself, and the corner says meanwhile that it waits.
 *
 * Run:  cd apps/web && npx playwright test tests/e2e/brainStarts.spec.ts --project=chromium
 */
import { expect, test, type Page, type Route } from "@playwright/test";

import { OPEN_VILLAGE_PATH } from "../../src/lib/openVillage";

interface Handle {
  __brain: { brain: { state: string; waiting: boolean; trouble: string; report: { ticks: number } | null }; sense: { ticks: number } };
}
const brain = (page: Page) =>
  page.evaluate(() => {
    const { brain: b, sense } = (window as unknown as Handle).__brain;
    return { state: b.state, waiting: b.waiting, trouble: b.trouble, learned: b.report?.ticks ?? 0, made: sense.ticks };
  });

const NETWORK = /\/brain\/v\d+\.json$/;
const CODE = /\/_next\/static\/.*worker.*\.js$/i;

/**
 * One visit whose first request for `what` after the yes comes to nothing: how long it takes to learn, and what was
 * said. The villagers' own worker has asked for the same two before the yes, and has had them.
 */
async function visit(page: Page, what: RegExp, how: "fails" | "never answers") {
  let asked = -1;
  const held: Route[] = [];
  await page.route(what, async (route) => {
    if (asked < 0 || asked++ > 0) return route.continue();
    if (how === "fails") return route.abort("connectionreset");
    held.push(route);
  });
  await page.goto(OPEN_VILLAGE_PATH, { waitUntil: "domcontentloaded" });
  await page.locator("[data-phase='ready']").waitFor({ timeout: 180_000 });
  await page.waitForFunction(() => !!(window as unknown as Handle).__brain, null, { timeout: 30_000 });
  await page.waitForTimeout(1500);
  asked = 0;
  await page.locator("[data-consent-yes]").click();
  const t0 = Date.now();
  let said = "";
  for (;;) {
    const b = await brain(page);
    if (b.waiting && !said) said = await page.locator("[data-live-gauge]").innerText();
    if (b.learned > 5) return { asked, after: (Date.now() - t0) / 1000, said, ...b };
    expect(b.state, `it gave up: ${b.trouble}`).toBe("learning");
    expect(Date.now() - t0, "a minute, and nothing learned").toBeLessThan(60_000);
    await page.waitForTimeout(200);
  }
}

for (const [name, what] of [["the network's file", NETWORK], ["the worker's code", CODE]] as const)
  for (const how of ["fails", "never answers"] as const)
    test(`${name} ${how} the first time, and it learns all the same`, async ({ page }) => {
      test.setTimeout(300_000);
      const v = await visit(page, what, how);
      console.log(`[brain] ${name} ${how} once: learning ${v.after.toFixed(1)} s after the yes, ${v.learned} of ${v.made} ticks${v.said ? `, saying "${v.said.replace(/\s+/g, " ")}"` : ""}`);
      expect(v.asked).toBeGreaterThan(1);
      if (how === "never answers") expect(v.said).toMatch(/Waiting for the network|Ağı bekliyor/);
    });
