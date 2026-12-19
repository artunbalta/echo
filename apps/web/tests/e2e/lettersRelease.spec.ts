import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 375, height: 850 }, isMobile: true, hasTouch: true });
test("consented, fresh forecasts and separately permitted type summaries stay sealed for 24 letters", async ({
  page,
}) => {
  const reports: any[] = [];
  await page.route("**/api/playtest/share", (r) => {
    reports.push(r.request().postDataJSON());
    return r.fulfill({ json: { ok: true } });
  });
  await page.goto("/playtest/study?group=1234567890abcdef");
  for (const id of ["adult", "first", "consent"]) await page.locator("#study-" + id).check();
  await expect(page.locator("[data-study-match]")).toHaveCount(0);
  await page.locator("[data-live-consent]").check();
  const match = page.locator("[data-study-match]");
  await expect(match).not.toBeChecked();
  await match.check();
  await page.locator("[data-study-start]").tap();
  await expect(page.locator("[data-live-status=synced]")).toBeVisible();
  for (let i = 0; i < 24; i++) {
    await expect(page.locator("[data-checkpoints]")).toHaveCount(0);
    await page
      .locator("[data-study-choice]")
      .nth(i % 2)
      .tap();
  }
  await expect(page.locator("[data-checkpoints] > div")).toHaveCount(3);
  await expect(page.locator("[data-live-status=synced]")).toBeVisible();
  expect(reports[0].data.count).toBe(0);
  expect(reports[0].consent).toBe("letters-2-research");
  expect(reports.slice(0, -1).every((x) => !x.data.study.fit)).toBe(true);
  const last = reports.at(-1).data;
  expect(last.study.batch).toBe("1234567890abcdef");
  expect(last.study.fit.rate).toHaveLength(3);
  expect(last.probe.middle).toHaveLength(6);
  expect(last.probe.tail).toHaveLength(6);
  expect(last.probe.noNetworks).toHaveLength(6);
  expect(last.log.echo).toHaveLength(18);
  expect(await page.locator("main").evaluate((e) => e.scrollWidth - e.clientWidth)).toEqual(0);
  await page.locator("[data-live-erase]").tap();
  await expect(page.locator("[data-live-status=removed]")).toBeVisible();
});
test("opting in on completion never enters the early-sharing sample", async ({ page }) => {
  const reports: any[] = [];
  await page.route("**/api/playtest/share", (r) => {
    reports.push(r.request().postDataJSON());
    return r.fulfill({ json: { ok: true } });
  });
  await page.goto("/playtest/study");
  for (const id of ["adult", "first", "consent"]) await page.locator("#study-" + id).check();
  await page.locator("[data-study-start]").tap();
  for (let i = 0; i < 24; i++) await page.locator("[data-study-choice]").nth(0).tap();
  await expect(page.locator("[data-study-private]")).toBeVisible();
  expect(reports).toHaveLength(0);
  await page.locator("[data-live-consent]").check();
  await page.locator("[data-study-direct]").tap();
  await expect(page.locator("[data-live-status=synced]")).toBeVisible();
  expect(reports).toHaveLength(1);
  expect(reports[0].data.study).toEqual({ version: "letters-2", entry: "end", match: false });
});
