import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("a fresh in-tab study hides forecasts, excludes personal answers and requires consent for every export", async ({
  page,
}) => {
  test.setTimeout(80000);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/")) requests.push(r.url());
  });
  await page.addInitScript(() => localStorage.setItem("echo.village.memory.v1.guest", "untouched"));
  await page.goto("/playtest/study");
  const start = page.locator("[data-study-start]");
  for (const k of ["adult", "first", "consent"]) {
    await expect(start).toBeDisabled();
    await page.locator("#study-" + k).check();
  }
  await start.tap();
  for (let i = 0; i < 24; i++) {
    await expect(page.locator("[data-study-result]")).toHaveCount(0);
    await expect(page.locator("[data-study-report]")).toHaveCount(0);
    if (i === 4) {
      await page.locator("[data-study-stop]").tap();
      await page.getByRole("button", { name: "Keep playing" }).tap();
    }
    await page
      .locator("[data-study-choice]")
      .nth(i % 2)
      .tap();
  }
  await expect(page.locator("#study-gains")).not.toBeChecked();
  await page.locator("[data-study-review]").tap();
  const report = async () => JSON.parse(await page.locator("[data-study-report]").innerText());
  const plain = await report();
  expect(Object.keys(plain)).toEqual(["schema", "id", "answered"]);
  expect(plain.answered).toBe(24);
  await expect(page.locator("[data-study-download]")).toBeDisabled();
  await page.locator("#study-export").check();
  await page.getByRole("button", { name: "Edit report" }).tap();
  await page.locator("#study-gains").check();
  await page.locator("[data-study-review]").tap();
  await expect(page.locator("#study-export")).not.toBeChecked();
  const scored = await report();
  expect(scored.id).toBe(plain.id);
  expect(Object.keys(scored.gains)).toHaveLength(5);
  await page.locator("#study-export").check();
  const download = page.waitForEvent("download");
  await page.locator("[data-study-download]").tap();
  const file = await download;
  expect(JSON.parse(await readFile(await file.path(), "utf8"))).toEqual(scored);
  await page.locator("[data-study-finish]").tap();
  await expect(page.locator("[data-study-result]")).toBeVisible();
  await expect(page.locator("[data-study-download]")).toHaveCount(0);
  await page.locator("[data-study-clear]").tap();
  await expect(page.locator("[data-study-view=cleared]")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("echo.village.memory.v1.guest"))).toBe("untouched");
  await page.goto("/playtest/review");
  const input = page.getByLabel("Study files");
  const files = [0, 1, 2, 3, 4].map((n) => ({
    name: n + ".json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...scored, id: String(n).repeat(24) })),
  }));
  await input.setInputFiles([...files, files[1]]);
  await expect(page.locator("[data-review-status]")).toContainText("5 accepted · 1 duplicates");
  await page.getByLabel("Eligible first attempts").fill("7");
  await expect(page.locator("[data-review-bounds]")).toBeVisible();
  const summaryFile = page.waitForEvent("download");
  await page.locator("[data-review-save]").tap();
  const summary = await readFile(await (await summaryFile).path(), "utf8");
  expect(summary).not.toContain("1".repeat(24));
  expect(JSON.parse(summary)).toMatchObject({ valid: 5, duplicates: 1, noReport: 2 });
  await input.setInputFiles({
    ...files[1],
    buffer: Buffer.from(JSON.stringify({ ...plain, id: "1".repeat(24) })),
  });
  await expect(page.locator("[data-review-status]")).toContainText("4 accepted");
  await expect(page.locator("[data-review-save]")).toBeDisabled();
  await expect(page.locator("[data-review-primary]")).toHaveCount(0);
  await page.locator("[data-review-clear]").tap();
  await expect(page.locator("[data-review-status]")).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("early exits can share only progress or withdraw entirely", async ({ page }) => {
  await page.goto("/playtest/study");
  for (const k of ["adult", "first", "consent"]) await page.locator("#study-" + k).check();
  await page.locator("[data-study-start]").tap();
  await page.locator("[data-study-choice]").first().tap();
  await page.locator("[data-study-stop]").tap();
  await page.locator("[data-study-early]").tap();
  await expect(page.locator("#study-gains")).toHaveCount(0);
  await page.locator("[data-study-review]").tap();
  const report = JSON.parse(await page.locator("[data-study-report]").innerText());
  expect(report.answered).toBe(1);
  expect(report.gains).toBeUndefined();
  await page.locator("[data-study-clear]").tap();
  await expect(page.locator("[data-study-report]")).toHaveCount(0);
});
