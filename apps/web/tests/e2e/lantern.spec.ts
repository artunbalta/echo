import { expect, test } from "@playwright/test";
import type { PlanetWorld } from "../../src/game/world/PlanetWorld";
import type { PlayerLayer } from "../../src/game/world/playerLayer";

const village = "/parcel/84dcee5ffffffff";

for (const fallback of [false, true]) {
  test(
    fallback
      ? "a missing traveller asset still leaves a playable village"
      : "the well can be answered without measurement or sound",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.text().includes("Shader Error")) errors.push(m.text());
      });
      await page.route("**/api/**", (r) => r.fulfill({ json: {} }));
      if (fallback) await page.route("**/world/game-hiker.glb", (r) => r.abort());
      await page.addInitScript(() => {
        localStorage.setItem("echo.lang", "tr");
        localStorage.setItem("echo.consent", JSON.stringify({ telemetry: false }));
        localStorage.setItem("echo.controls.seen", "1");
      });
      await page.goto(village, { waitUntil: "domcontentloaded" });
      const start = page.locator('[data-lantern="quiet"] button');
      await expect(start).toContainText("Uzakta bir çan sesi", { timeout: 60000 });
      await start.click();
      await expect(page.locator('[data-lantern="follow"]')).toBeVisible();
      const state = await page.evaluate(() => {
        const ctx = (window as unknown as { __world: PlanetWorld }).__world.context();
        const { x, y } = ctx.region.village!.plan.centre;
        const player = ctx.layer<PlayerLayer>("player")!;
        const g = ctx.scene.getObjectByName("lantern-trail") as import("three").Points;
        const skinned = !!ctx.scene.getObjectByName("traveller");
        player.setPosition(x / ctx.frame.tileM + 1.41, -y / ctx.frame.tileM);
        return { skinned, points: g.geometry.drawRange.count };
      });
      expect(state.skinned).toBe(!fallback);
      expect(state.points).toBeGreaterThan(27);
      await expect(page.locator('[data-lantern="follow"] button')).toContainText("Kuyuya seslen");
      await page.keyboard.press("f");
      await expect(page.locator('[data-lantern="answer"]')).toBeVisible();
      // A missed beat costs nothing. Allow a retry for a heavily loaded browser.
      const carry = page.locator('[data-lantern="carry"]');
      for (let i = 0; i < 6 && !(await carry.count()); i++) {
        const cue = page.locator("button.listening");
        await cue.waitFor({ state: "visible", timeout: 6000 });
        await page.keyboard.press("f");
        await cue.waitFor({ state: "hidden", timeout: 3000 });
      }
      await expect(carry).toBeVisible();
      expect(await page.evaluate(() => localStorage.getItem("echo.calls"))).toBeNull();
      expect(errors).toEqual([]);
    },
  );
}
