import { expect, test } from "@playwright/test";

for (const width of [390, 1360]) {
  test("book keeps its previous illustration until the leaf turns at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route("**/api/**", r => r.fulfill({ status: 204 }));
    await page.goto("/echo#story");
    const book = page.locator("#story [data-cover]");
    await expect(book).toBeVisible();
    const delta = await book.evaluate(el => {
      const mid = (e: Element) => {
        const r = e.getBoundingClientRect();
        return r.x + r.width / 2;
      };
      return Math.max(Math.abs(mid(el) - mid(el.parentElement!)), Math.abs(mid(el.querySelector("svg")!) - mid(el)));
    });
    expect(delta).toBeLessThan(.1);
    const next = page.locator("[data-legend-next]");
    await next.click();
    await expect(book).toHaveAttribute("data-cover", "false");
    await expect(book).toHaveAttribute("data-turning", "false");
    const old = await book.locator("[data-art-page] svg").first().evaluate(el => el.innerHTML);
    // Sample synchronously after the click commit, before the first frame
    // can advance. On a phone the outgoing picture travels with the leaf.
    const retained = await next.evaluate(async (el, phone) => {
      if (!(el instanceof HTMLElement)) throw Error("Expected a page button");
      el.click();
      await Promise.resolve();
      const book = document.querySelector("#story [data-cover]")!;
      const face = phone ? book.lastElementChild!.firstElementChild! : book.querySelector("[data-art-page]")!;
      return [book.getAttribute("data-turning"), face.querySelector("svg")?.innerHTML];
    }, width < 600);
    expect(retained).toEqual(["true", old]);
    await expect(book).toHaveAttribute("data-turning", "false");
    await expect(book.locator("[data-art-page]")).toHaveAttribute("data-art-page", "2");
    await page.locator("[data-legend-prev]").click();
    await expect(book).toHaveAttribute("data-turning", "false");
    await expect(book.locator("[data-art-page]")).toHaveAttribute("data-art-page", "1");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator("[data-legend-prev]").click();
    await expect(book).toHaveAttribute("data-cover", "true");
    await expect(book).toHaveAttribute("data-turning", "false");
  });
}
