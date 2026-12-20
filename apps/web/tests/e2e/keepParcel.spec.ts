/**
 * The result, the parcel held for you and the email that keeps it (DECISIONS C115), as a phone meets them,
 * and the ways the village can fail to open: each ends at the email box.
 */
import { test, expect, type Page } from "@playwright/test";

const PARCEL = { cell: "8482589ffffffff", key: "0123456789abcdef0123456789abcdef" };
const VILLAGE = "/parcel/84dcee5ffffffff?look=1";
test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

/** The site with its server's answers made up. Returns what was sent. */
async function site(page: Page, held = true) {
  const sent = { steps: [] as { step: string; ref?: string }[], joins: [] as Record<string, unknown>[], holds: 0 };
  await page.route("**/api/**", (r) => r.fulfill({ json: {} }));
  await page.route("**/api/steps", (r) => {
    sent.steps.push(r.request().postDataJSON());
    return r.fulfill({ status: 204 });
  });
  await page.route("**/api/parcel/hold", (r) => {
    sent.holds++;
    return held ? r.fulfill({ json: { ...PARCEL, until: Date.now() + 48 * 3_600_000 } }) : r.fulfill({ status: 503, json: {} });
  });
  await page.route("**/api/waitlist", (r) => {
    if (r.request().method() === "POST") sent.joins.push(r.request().postDataJSON());
    return r.fulfill({ json: { ok: true, kept: held } });
  });
  return sent;
}
async function play(page: Page) {
  for (const [i, v] of [0, 1, 1, 0].entries()) await page.locator(`[data-story-scene="${i}"] [data-choice="${v}"]`).click();
}

for (const height of [568, 664]) {
  test(`the email box is under the result without scrolling at ${height}, and stays`, async ({ page }) => {
    const sent = await site(page);
    await page.setViewportSize({ width: height === 568 ? 320 : 390, height });
    await page.goto("/echo/first?ref=x#play");
    await play(page);
    const result = page.locator("[data-result]");
    await expect(result.locator("h1")).toContainText("1 of 3");
    await expect(result).toContainText("Parcel 8482589 is held for you for 48 hours. Leave your email to keep it.");
    await expect(result.locator("form")).toBeInViewport({ ratio: 1 });
    await expect(result.locator("[data-enter-village]")).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.waitForTimeout(1500);
    await expect(result.locator("form")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);

    await result.locator("input[type=email]").fill("guest@example.com");
    await result.locator("form button").click();
    await expect(result).toContainText("Parcel 8482589 is kept for you.");
    await expect(result.locator("form")).toHaveCount(0);
    expect(sent.joins).toEqual([{ entry: "landing", lang: "en", email: "guest@example.com", website: "", parcel: PARCEL }]);
    expect(sent.holds).toBe(1);
    // The four the launch is read by, less the village, each with the link's tag.
    expect(sent.steps.filter((s) => ["play", "ferry_finished", "joined"].includes(s.step))).toEqual([
      { step: "play", ref: "x" },
      { step: "ferry_finished", ref: "x" },
      { step: "joined", ref: "x" },
    ]);
    expect(JSON.stringify(sent.steps)).not.toContain("guest");
  });
}

test("a link's tag survives a press on the main button before the page has woken up", async ({ page }) => {
  const sent = await site(page);
  // No script on the landing: what a slow phone is for its first seconds.
  const onLanding = () => page.url() === "about:blank" || new URL(page.url()).pathname === "/echo";
  await page.route(/\/_next\/static\/.*\.js/, (r) => (onLanding() ? r.abort() : r.continue()));
  await page.goto("/echo?ref=x");
  expect(await page.evaluate(() => sessionStorage.getItem("echo.ref")), "the landing woke up after all").toBeNull();
  await page.locator("[data-first-play]").click();
  // Straight into the world (C116), and the world is where the tag is first counted.
  await expect(page).toHaveURL(/\/parcel\/84dcee5ffffffff$/);
  await expect.poll(() => sent.steps.find((s) => s.step === "arrived"), { timeout: 60_000 }).toEqual({ step: "arrived", ref: "x" });
});

test("with no parcel to hold, none is spoken of and the list still takes an email", async ({ page }) => {
  const sent = await site(page, false);
  await page.goto("/echo/first#play");
  await play(page);
  const result = page.locator("[data-result]");
  await expect(result).toContainText("We’ll email you when a place opens in the village.");
  await expect(result).not.toContainText("Parcel");
  await result.locator("input[type=email]").fill("guest@example.com");
  await result.locator("form button").click();
  await expect(result.locator("[role=status]").last()).toContainText("on the list");
  expect(sent.joins[0]).not.toHaveProperty("parcel");
});

test("a browser without WebGL 2 goes straight to the email box, and is not offered the village after the game", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return /webgl/.test(kind) ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as never;
  });
  const sent = await site(page);
  await page.goto(VILLAGE);
  const gate = page.locator("[data-preview-gate=unavailable]");
  await expect(gate.locator("form")).toBeInViewport({ ratio: 1, timeout: 20000 });
  await expect(gate).toContainText("Parcel 8482589 is held for you");
  expect(sent.steps.map((s) => s.step)).toContain("village_failed");
  await page.goto("/echo/first#play");
  await play(page);
  await expect(page.locator("[data-result] form")).toBeVisible();
  await expect(page.locator("[data-enter-village]")).toHaveCount(0);
});

test("a page that died loading the village opens on the email box, and can try again", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    sessionStorage.setItem("echo.village.loading", "1");
  });
  await site(page);
  await page.goto(VILLAGE);
  await expect(page.locator("[data-preview-gate=unavailable] form")).toBeVisible({ timeout: 20000 });
  await page.locator("[data-try-village]").click();
  await expect(page.locator("[data-phase=ready]")).toBeVisible({ timeout: 45000 });
  expect(await page.evaluate(() => sessionStorage.getItem("echo.village.loading"))).toBeNull();
});

test("a slow village puts the box up, leaves it while someone types, and the look has not begun", async ({ page }) => {
  await site(page);
  await page.route(/chunks.*PlanetWorld/, async (r) => {
    await new Promise((done) => setTimeout(done, 9000));
    await r.continue();
  });
  await page.goto(VILLAGE);
  const box = page.locator("[data-preview-gate=loading]");
  await expect(box.locator("form")).toBeVisible({ timeout: 12000 });
  await box.locator("input[type=email]").fill("half@typed");
  await expect(page.locator("[data-enter-now]")).toBeVisible({ timeout: 45000 });
  await expect(box.locator("input[type=email]")).toHaveValue("half@typed");
  await page.locator("[data-enter-now]").click();
  await expect(box).toHaveCount(0);
  expect(Number(await page.locator("[data-preview-left]").getAttribute("data-preview-left"))).toBeGreaterThan(20);
});

test("a parcel's link shows that parcel and nothing of anyone's result", async ({ request }) => {
  const html = await (await request.get(`/parcel/${PARCEL.cell}?ref=parcel`)).text();
  const meta = (name: string) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(html)?.[1];
  expect(meta("og:title")).toBe("Parcel 8482589 · ECHO");
  for (const name of ["og:image", "twitter:image"]) expect(meta(name)).toMatch(new RegExp(`/parcel/${PARCEL.cell}/card\\.png$`));
  expect(meta("twitter:card")).toBe("summary_large_image");
  for (const name of ["og:title", "og:description"]) expect(meta(name)).not.toMatch(/score|of 3|predict|personality/i);
  const card = await request.get(`/parcel/${PARCEL.cell}/card.png`);
  expect(card.headers()["content-type"]).toBe("image/png");
  const png = await card.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  expect((await request.get("/parcel/nonsense/card.png")).status()).toBe(404);
});
