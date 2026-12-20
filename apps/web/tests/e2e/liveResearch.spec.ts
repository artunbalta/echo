import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

test("live sharing requires an opt-in, preserves the latest update through failure and forgets a deleted run", async ({
  page,
}) => {
  const posts: Record<string, unknown>[] = [];
  await page.route("**/api/playtest/share", (r) => {
    posts.push(r.request().postDataJSON());
    return r.fulfill({ status: posts.length === 1 ? 503 : 200, json: { ok: posts.length !== 1 } });
  });
  await page.goto("/playtest/study");
  const box = page.locator("[data-live-consent]");
  await expect(box).not.toBeChecked();
  for (const id of ["adult", "first", "consent"]) await page.locator("#study-" + id).check();
  await box.check();
  expect(posts).toHaveLength(0);
  await page.locator("[data-study-start]").tap();
  await expect(page.locator("[data-live-status=failed]")).toBeVisible();
  await page.locator("[data-live-retry]").tap();
  await expect(page.locator("[data-live-status=synced]")).toBeVisible();
  await page.locator("[data-study-choice]").first().tap();
  await expect.poll(() => posts.length).toBe(3);
  expect(posts[2].secret).toEqual(posts[0].secret);
  expect(posts[2].data).toMatchObject({ kind: "study", count: 1, phase: "playing" });
  await page.locator("[data-live-erase]").tap();
  await expect(page.locator("[data-live-status=removed]")).toBeVisible();
  expect(posts.at(-1)).toEqual({ secret: posts[0].secret, remove: true });
  await page.locator("[data-study-choice]").first().tap();
  expect(posts.length).toBe(4);
  expect(
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("echo.research."))),
  ).toEqual([]);
});
test("only one friend accepting keeps both participants private", async ({ page }) => {
  let sent = 0;
  await page.route("**/api/playtest/share", (r) => {
    sent++;
    return r.fulfill({ json: { ok: true } });
  });
  await page.goto("/playtest/pair");
  for (const q of ["#pair-player", "#pair-friend", "[data-live-consent]"]) await page.locator(q).check();
  await expect(page.locator("[data-live-friend]")).not.toBeChecked();
  await page.locator("[data-pair-start]").tap();
  await page.locator("[data-local-begin]").tap();
  await expect(page.locator("[data-live-status]")).toHaveCount(0);
  expect(sent).toBe(0);
});
test("dashboard is locked on a new device", async ({ page }) => {
  await page.goto("/playtest/dashboard");
  await expect(page.locator("[data-dashboard=private] input[name=key]")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("[data-run]")).toHaveCount(0);
});
