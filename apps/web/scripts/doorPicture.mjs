/**
 * The village as one arrives in it, in black and white, for whoever waits for it (`components/world/VillageLoad.tsx`):
 * taken from the village itself, at four in the afternoon, with nobody in it. Take it again when what is seen
 * from the arrival has changed.
 *
 *   node scripts/doorPicture.mjs http://localhost:3000     (a village in development, which has its handles)
 *
 * The world's lens is fixed by its height, so the wide one, cut at its sides, is what any window shows; the tall one is
 * the middle of the same view, sharper, for a phone. What drifts through the air is not in it: of nine pictures a moment
 * apart the middle value of every point is kept. It is printed light, as everything else here that is black on white.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test"), sharp = require("sharp");
const at = process.argv[2] ?? "http://localhost:3000", HOUR = 16, DAY_MS = 720_000;
const village = `${at}/parcel/84dcee5ffffffff`;
const printed = Uint8Array.from({ length: 256 }, (_, v) => 255 * Math.min(1, v / 198) ** 0.7);

const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const hourNow = () => window.__world.context().layer("sky").timeOfDay() * 24;
async function visit(page) {
  await page.goto(village, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-phase="ready"]', { timeout: 120_000 });
  await page.waitForFunction(() => window.__world?.context()?.layer("player"));
}
async function take(name, viewport, deviceScaleFactor, quality) {
  // what the clock says now, and a page whose clock is as much later as it takes to be at the hour
  const look = await browser.newPage();
  await visit(look);
  const [hour, when] = [await look.evaluate(hourNow), Date.now()];
  await look.close();
  const page = await browser.newPage({ viewport, deviceScaleFactor });
  await page.addInitScript(
    (shift) => ((now) => (Date.now = () => now() + shift))(Date.now.bind(Date)),
    ((((HOUR - hour) % 24) + 24) % 24) / 24 * DAY_MS - 6000 - (Date.now() - when),
  );
  await visit(page);
  await page.addStyleTag({ content: "body * { visibility: hidden } canvas { visibility: visible !important }" });
  // nobody is in it, people or animals: whatever bends has its place at the top of the scene, and is not shown again
  await page.evaluate(() => {
    const { scene } = window.__world.context(), bodies = new Set();
    scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      while (o.parent && o.parent !== scene) o = o.parent;
      bodies.add(o);
    });
    for (const o of bodies) Object.defineProperty(o, "visible", { get: () => false, set() {} });
  });
  await page.waitForTimeout(3000);
  const shots = [];
  for (let k = 0; k < 9; k++) {
    shots.push(await sharp(await page.screenshot()).greyscale().raw().toBuffer({ resolveWithObject: true }));
    await page.waitForTimeout(350);
  }
  const { info } = shots[0], out = Buffer.alloc(info.width * info.height), v = new Uint8Array(9);
  for (let i = 0; i < out.length; i++) {
    for (let k = 0; k < 9; k++) v[k] = shots[k].data[i * info.channels];
    out[i] = printed[v.sort()[4]];
  }
  const file = await sharp(out, { raw: { width: info.width, height: info.height, channels: 1 } }).webp({ quality, effort: 6 }).toBuffer();
  const to = `public/assets/${name}-${createHash("sha256").update(file).digest("hex").slice(0, 12)}.webp`;
  writeFileSync(new URL(`../${to}`, import.meta.url), file);
  console.log(to, `${info.width} x ${info.height}, ${(file.length / 1024).toFixed(0)} KB, at ${(await page.evaluate(hourNow)).toFixed(1)}`);
  await page.close();
}
await take("door-wide", { width: 1800, height: 900 }, 1, 50);
await take("door-tall", { width: 480, height: 900 }, 1.5, 50);
await browser.close();
