import { test, expect } from "@playwright/test";

for (const [width, path] of [
  [320, "/echo"],
  [390, "/echo/tr"],
  [1320, "/echo"],
] as const) {
  test(`join without scrolling at ${width} and recover from offline`, async ({ page }) => {
    const posts: unknown[] = [];
    await page.setViewportSize({ width, height: 670 });
    await page.route("**/api/waitlist", (r) => {
      if (r.request().method() !== "POST") return r.fulfill({ json: { available: false } });
      posts.push(r.request().postDataJSON());
      return r.fulfill({ status: posts.length === 1 ? 503 : 200, json: { ok: posts.length === 2 } });
    });
    await page.goto(path + "#waitlist");
    const form = page.locator("header#waitlist form");
    await expect(form).toBeInViewport({ ratio: 1 });
    await expect(page.locator("a[data-first-play]")).toBeVisible();
    expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollWidth])).toEqual([
      0,
      width,
    ]);
    await form.locator("input[type=email]").fill("guest@example.com");
    await form.locator("button").click();
    await expect(page.locator("header#waitlist [role=alert]")).toBeVisible();
    await form.locator("button").click();
    await expect(page.locator("header#waitlist [role=status]")).toBeVisible();
    expect(posts[1]).toEqual({
      entry: "landing",
      lang: path === "/echo/tr" ? "tr" : "en",
      email: "guest@example.com",
      website: "",
    });
    expect(posts).toHaveLength(2);
    expect(new URL(page.url()).pathname).toEqual(path);
  });
}

test("owner waitlist loads contact details on request only, pages and locks on expiry", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 790 });
  const requests: string[] = [];
  await page.route("**/api/playtest/owner", (r) =>
    r.fulfill({ json: { files: [], plans: [], now: Date.now() } }),
  );
  // Unanswered, its 401 locks the page halfway through: the server here has no owner.
  await page.route("**/api/playtest/owner/funnel**", (r) => r.fulfill({ status: 503, json: { ok: false } }));
  await page.route("**/api/playtest/owner/waitlist**", (r) => {
    const pg = new URL(r.request().url()).searchParams.get("page");
    if (!pg) return r.fulfill({ json: { total: 1001 } });
    requests.push(pg);
    if (requests.length > 2) return r.fulfill({ status: 401, json: { ok: false } });
    return r.fulfill({
      json: {
        total: 1001,
        rows: [
          {
            email: "guest" + pg + "@example.com",
            name: "",
            seat: 1001,
            created_at: new Date().toISOString(),
          },
        ],
        more: true,
      },
    });
  });
  await page.goto("/playtest/dashboard");
  await expect(page.getByText("1,001 / 1,000")).toBeVisible();
  expect(requests).toEqual([]);
  await page.getByText("View signups").click();
  await expect(page.getByText("guest0@example.com")).toBeVisible();
  await page.getByText("Older", { exact: true }).click();
  await expect(page.getByText("guest1@example.com")).toBeVisible();
  await page.getByText("Update list").click();
  await expect(page.getByText("Owner key")).toBeVisible();
  await expect(page.getByText("guest1@example.com")).toHaveCount(0);
  expect(requests).toEqual(["0", "1", "1"]);
});
