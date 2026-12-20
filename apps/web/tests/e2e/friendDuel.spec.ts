import { expect, test, type Page } from "@playwright/test";

/** Distinct guest, owner and returning-owner tab. No database, clipboard permission
 * or host permission is required. Only the anonymous funnel beacons may leave. */
async function isolate(page: Page, steps: string[]) {
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const sent = req.postDataJSON();
    // A parcel is asked for with nothing said of who or what was chosen (C115).
    if (new URL(req.url()).pathname === "/api/parcel/hold") {
      expect(sent).toEqual({});
      return route.fulfill({ status: 503, json: {} });
    }
    expect(new URL(req.url()).pathname).toBe("/api/steps");
    // A step, and the tag of the link it came by: an invitation's is "friend".
    expect(sent).toEqual({ step: expect.any(String), ...("ref" in sent ? { ref: "friend" } : {}) });
    steps.push(req.postDataJSON().step);
    await route.fulfill({ json: { ok: true } });
  });
}

async function readLink(page: Page) {
  await page.locator("[data-letter-toggle]").click();
  return page.locator("[data-letter-url]").inputValue();
}

test("a saved owner can invite before playing, unseal in another tab and compare after reload", async ({ page, browser }) => {
  const ownerSteps: string[] = [],
    guestSteps: string[] = [];
  await isolate(page, ownerSteps);
  await page.goto("/echo/first");
  await page.locator("[data-invite]").click();
  await page.locator("[data-save]").click();
  const invite = await readLink(page);
  expect(invite).toMatch(/\/duel\?ref=friend#invite\.1\./);
  await page.locator("[data-friend-close]").click();

  const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await isolate(guest, guestSteps);
  await guest.goto(invite);
  for (const [index, choice] of [0, 1, 1].entries()) {
    await guest.locator('[data-duel-scene="' + index + '"] [data-predict="' + choice + '"]').click();
  }
  await guest.locator('[data-duel-edit="2"]').click();
  await guest.locator('[data-predict="0"]').click();
  await guest.locator("[data-seal-letter]").click();
  const reply = await readLink(guest);
  expect(reply).toMatch(/\/first#reply\.1\./);
  await expect.poll(() => guestSteps).toEqual(["duel_arrived", "duel_finished"]);
  expect(await guest.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("echo.first")))).toEqual([]);
  await guest.goto(reply);
  await expect(guest.locator('[data-friend-error="wrong"]')).toBeVisible();
  await guest.close();

  const alt = await page.context().newPage();
  await isolate(alt, ownerSteps);
  await alt.goto(reply);
  await expect(alt.locator("[data-friend-waiting]")).toBeVisible();
  await expect(alt.locator("[data-duel-result]")).toHaveCount(0);
  expect(new URL(alt.url()).hash).toBe("");
  await alt.close();
  await page.reload();
  for (const [index, choice] of [1, 0, 1, 0].entries()) {
    await page.locator('[data-story-scene="' + index + '"] [data-choice="' + choice + '"]').click();
  }
  await page.locator("[data-unseal]").click();
  await expect(page.locator("[data-reveal]")).toBeVisible();
  await page.locator("[data-invite]").click();
  await expect(page.locator('[data-score="friend"] strong')).toHaveText("3 / 3");
  await expect(page.locator('[data-score="self"]')).toHaveCount(0);
  await page.locator("[data-score-card]").click();
  await expect(page.locator("[data-download-card]")).toHaveAttribute("href", /^blob:/);
  await page.locator("[data-friend-close]").click();

  await page.locator("[data-reset]").click();
  await page.locator("[data-confirm-erase]").click();
  await expect(page.locator("[data-invite]")).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("echo.first")))).toEqual([]);
  await page.goto(reply);
  await expect(page.locator('[data-friend-error="wrong"]')).toBeVisible();
});

test("on one screen, a curtain in each direction protects the in-progress and already finished story", async ({ page }) => {
  await isolate(page, []);
  await page.goto("/echo/first");
  await page.locator('[data-story-scene="0"] [data-choice="1"]').click();
  await page.locator('[data-story-scene="1"] [data-choice="0"]').click();
  await page.locator("[data-invite]").click();
  await page.locator("[data-save]").click();
  const handOver = async (picks: number[]) => {
    await page.locator("[data-pass-phone]").click();
    await expect(page.locator('[data-pass-curtain="give"]')).toBeVisible();
    await expect(page.locator("[data-duel-result]")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-pass-curtain="give"]')).toBeVisible();
    await page.locator("[data-pass-begin]").click();
    for (const [i, pick] of picks.entries()) {
      await page.locator('[data-duel-scene="' + i + '"] [data-predict="' + pick + '"]').click();
    }
    await page.locator("[data-seal-letter]").click();
    await expect(page.locator('[data-pass-curtain="return"]')).toBeVisible();
    await expect(page.locator("[data-duel-edit]")).toHaveCount(0);
    await page.locator("[data-pass-return]").click();
  };
  await handOver([0, 1, 0]);
  await expect(page.locator("[data-friend-panel]")).toHaveCount(0);
  await page.locator('[data-story-scene="2"] [data-choice="1"]').click();
  await page.locator('[data-story-scene="3"] [data-choice="0"]').click();
  await page.locator("[data-unseal]").click();
  await page.locator("[data-reveal] [data-invite]").click();
  await expect(page.locator('[data-score="friend"] strong')).toHaveText("3 / 3");
  await page.locator("[data-friend-panel] summary").last().click();
  await handOver([1, 0, 1]);
  await expect(page.locator('[data-friend-error="occupied"]')).toBeVisible();
  await page.locator("[data-reply-replace]").click();
  await expect(page.locator('[data-score="friend"] strong')).toHaveText("0 / 3");
});
