import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const village = "/parcel/84dcee5ffffffff?look=1#learning";
const key = "echo.village.memory.v1.guest";

test("the real loss curve, local checkpoints and a blind test survive a new visit", async ({ page }) => {
  test.setTimeout(160000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (r) => r.fulfill({ json: {} }));
  await page.addInitScript(() => {
    if (!location.protocol.startsWith("http")) return;
    localStorage.setItem("echo.lang", "en");
    localStorage.setItem("echo.controls.seen", "1");
  });
  const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
  const tab = (name: string) => page.locator("[data-echo-tab=" + name + "]").tap();
  const chart = page.locator("[data-learning-curve]");
  const score = page.locator("[data-blind-result]");
  const go = async () => {
    await page.goto(village, { waitUntil: "domcontentloaded" });
    await expect(chart).toBeVisible({ timeout: 65000 });
  };
  await go();
  await expect(chart).toHaveAttribute("data-learning-count", "0");
  expect(await read()).toBeNull();
  await tab("notes");
  await page.locator("[data-enable-memory]").tap();
  await page.locator("[data-visit-note]").tap();
  for (let i = 0; i < 18; i++) {
    await page.locator('[data-visit-choice="' + (i % 3 ? 0 : 1) + '"]').tap();
    await expect(page.locator("[data-note-loss]")).toBeVisible();
    if (i === 5) {
      await tab("test");
      await expect(page.locator("[data-checkpoint]")).toContainText("6 / 18");
      await expect(score).toHaveCount(0);
      await tab("notes");
    }
    if (i < 17) await page.locator("[data-visit-next]").tap();
  }
  await expect(page.locator("[data-open-blind]")).toBeVisible();
  await page.locator("[data-live-loss]").tap();
  await expect(chart).toHaveAttribute("data-learning-count", "18");
  await page.locator("[data-network-view] > summary").tap();
  await expect(page.locator("[data-network-unit]").first()).toBeVisible();
  await page.locator("[data-network-view] > summary").tap();
  await page.getByLabel("Chart measure").selectOption("raw");
  await page.getByLabel("Previous choice").tap();
  await expect(page.locator("[data-learning-inspect]")).toHaveAttribute("data-learning-inspect", "17");
  await page.locator("[data-mixture] summary").tap();
  await expect(page.locator("[data-mixture] tbody tr")).toHaveCount(4);
  const download = page.waitForEvent("download");
  await page.locator("[data-learning-download]").tap();
  const csv = await readFile(await (await download).path(), "utf8");
  const [keys, ...rows] = csv.split("\r\n");
  expect(rows.length).toBe(18);
  for (const line of rows) {
    const values = line.split(",");
    const fields = Object.fromEntries(keys.split(",").map((k, i) => [k, values[i]]));
    const selected = (model: string) =>
      Number(fields[model + "_probabilities"].split("|")[Number(fields.chosen_index)]);
    for (const model of ["echo", "frequency", "network", "network_no_trace"]) {
      expect(Number(fields[model + "_nll"])).toBeCloseTo(-Math.log(selected(model)), 10);
    }
    const reconstructed = ["prior", "frequency", "network", "network_no_trace"].reduce(
      (v, k) => v + Number(fields["weight_" + (k === "network_no_trace" ? "no_trace" : k)]) * selected(k),
      0,
    );
    expect(reconstructed).toBeCloseTo(selected("echo"), 10);
  }
  const saved = await read();
  await tab("test");
  for (let i = 0; i < 3; i++) await page.locator("[data-blind-choice]").first().tap();
  await expect(score).toHaveCount(0);
  await page.goto("about:blank");
  await go();
  await expect(chart).toHaveAttribute("data-learning-count", "18");
  await tab("test");
  await expect(page.locator("[data-blind-prompt]")).toHaveAttribute("data-blind-prompt", "3");
  for (let i = 3; i < 6; i++) await page.locator("[data-blind-choice]").first().tap();
  await expect(score).toBeVisible();
  const done = await read();
  expect(done.log).toEqual(saved.log);
  expect(done.challenge.early).toEqual(saved.challenge.early);
  expect(done.challenge.late).toEqual(saved.challenge.late);
  await tab("notes");
  await page.locator("[data-manage-memory] summary").tap();
  await page.locator("[data-forget-memory]").tap();
  await page.locator("[data-confirm-forget]").tap();
  await tab("loss");
  await expect(chart).toHaveAttribute("data-learning-count", "0");
  expect(await read()).toBeNull();
  expect(errors).toEqual([]);
});
