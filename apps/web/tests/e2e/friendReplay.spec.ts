import { expect, test, type Page } from "@playwright/test";

async function readLink(page: Page, mode: "invite" | "reply" | "score") {
  const form = page.locator('[data-transfer="' + mode + '"]');
  await form.locator("[data-letter-toggle]").click();
  return form.locator("[data-letter-url]").inputValue();
}

test("a reply sent after the crossing can be replayed and a totals-only scorecard shared", async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true });
  try {
    for (const tab of [page, guest]) {
      await tab.addInitScript(() => localStorage.setItem("echo.lang", "en"));
      await tab.route("**/api/**", (route) => route.fulfill({ json: {} }));
    }
    await page.goto("/echo/first");
    for (const [i, pick] of [1, 0, 1, 1].entries()) {
      await page.locator('[data-story-scene="' + i + '"] [data-choice="' + pick + '"]').click();
    }
    await page.locator("[data-unseal]").click();
    await page.locator("[data-invite]").click();
    await page.locator("[data-save]").click();
    const invite = await readLink(page, "invite");
    await page.locator("[data-link-qr] summary").click();
    await expect(page.locator("[data-link-code]")).toBeVisible();
    await page.locator("[data-friend-close]").click();
    await guest.goto(invite);
    for (const [i, pick] of [0, 0, 1].entries()) {
      await guest.locator('[data-duel-scene="' + i + '"] [data-predict="' + pick + '"]').click();
    }
    await guest.locator("[data-seal-letter]").click();
    await page.goto(await readLink(guest, "reply"));
    const friend = page.locator('[data-score="friend"] strong');
    await expect(friend).toHaveText("2 / 3");
    const echo = await page.locator('[data-score="echo"] strong').innerText();
    await page.locator("[data-duel-replay]").click();
    await expect(friend).toHaveText("1 / 1");
    await expect(page.locator('[data-duel-frame="0"] [data-duel-chance]')).toContainText("%");
    await page.locator('[data-result-row="1"]').click();
    await expect(friend).toHaveText("2 / 3");
    const rain = page.locator('[data-duel-frame="1"]');
    await expect(rain.locator("dd").nth(0)).toHaveText("Stay where I am");
    await expect(rain.locator("dd").nth(1)).toHaveText("Give up my spot");
    await page.locator("[data-score-card]").click();
    await expect(page.locator("[data-download-card]")).toHaveAttribute("href", /^blob:/);
    const score = await readLink(page, "score");
    expect(score).toBe(new URL("/duel?ref=friend#scores.1.en.2" + echo[0], invite).href);
    await guest.goto(score);
    await expect(guest.locator('[data-shared-score] [data-score="friend"] strong')).toHaveText("2 / 3");
    await expect(guest.locator("[data-play-rematch]")).toHaveAttribute("href", "/echo/first");
    await guest.getByRole("button", { name: "Türkçe" }).click();
    await expect(guest.locator("[data-duel]")).toHaveAttribute("lang", "tr");
    await guest.goto(score + ".bad");
    await expect(guest.locator("[data-invite-paste]")).toBeVisible();
    await expect(guest.locator("[data-shared-score], [data-duel-scene]")).toHaveCount(0);
    expect(
      await guest.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("echo.first"))),
    ).toEqual([]);
  } finally {
    await guest.close();
  }
});
