import { test, expect } from "@playwright/test";

test("a first story stays isolated, requires adult consent and reports only after opt-in", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/**", (r) => {
    calls.push(r.request().url());
    return r.fulfill({ json: {} });
  });
  await page.addInitScript(() => localStorage.setItem("echo.first.ferry.1", "untouched"));
  await page.goto("/playtest");
  const start = page.locator("[data-field-start]");
  await expect(start).toBeDisabled();
  await page.locator("#field-adult").check();
  await expect(start).toBeDisabled();
  await page.locator("#field-consent").check();
  await start.click();
  await page.locator("[data-invite]").click();
  await page.getByRole("button", { name: "Keep playing" }).click();
  for (const [i, k] of [0, 1, 0, 1].entries()) {
    await page.locator('[data-story-scene="' + i + '"] [data-choice="' + k + '"]').click();
  }
  await page.locator("[data-unseal]").click();
  await page.locator("[data-reveal]").waitFor();
  await page.locator("[data-end-test]").click();
  await page.locator('[data-help="false"]').click();
  await page.locator('[data-understanding="before"]').click();
  await page.locator('[data-clarity="4"]').click();
  await page.locator("#field-trust").check();
  await page.locator("[data-field-review]").click();
  const read = async () => JSON.parse(await page.locator("[data-field-report]").innerText());
  const first = await read();
  expect(first).toMatchObject({
    schema: "echo.playtest.1",
    completed: true,
    assisted: false,
    comprehension: "before",
    clarity: 4,
    friend: true,
    friction: ["trust"],
  });
  expect(first.seconds).toBeGreaterThan(0);
  expect(first.score).toBeUndefined();
  await expect(page.locator("[data-field-copy]")).toBeDisabled();
  await page.getByRole("button", { name: "Edit feedback" }).click();
  await page.locator("#field-score").check();
  await page.locator("[data-field-review]").click();
  const second = await read();
  expect(second.id).toBe(first.id);
  expect(second.seconds).toBe(first.seconds);
  expect(Object.keys(second.score).sort()).toEqual(["gain", "model", "n"]);
  await page.locator("#field-export").check();
  const downloaded = page.waitForEvent("download");
  await page.locator("[data-field-download]").click();
  expect((await downloaded).suggestedFilename()).toBe("echo-playtest.json");
  await page.locator("[data-field-clear]").click();
  await expect(page.locator("[data-field-report]")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("echo.first.ferry.1"))).toBe("untouched");
  expect(calls).toHaveLength(0);
});

test("withdrawal and early feedback are separate exits", async ({ page }) => {
  await page.goto("/playtest");
  for (const submit of [true, false]) {
    await page.locator("#field-adult").check();
    await page.locator("#field-consent").check();
    await page.locator("[data-field-start]").click();
    await page.locator("[data-end-test]").click();
    if (submit) {
      await page.locator("[data-field-early]").click();
      await expect(page.locator("#field-score")).toHaveCount(0);
      await page.locator("[data-field-review]").click();
      expect(JSON.parse(await page.locator("[data-field-report]").innerText())).toMatchObject({
        completed: false,
        seconds: null,
      });
    }
    await page.locator("[data-field-clear]").click();
    await expect(page.locator('[data-field-view="cleared"]')).toBeVisible();
    await page.reload();
  }
});
