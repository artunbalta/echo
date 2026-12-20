/** How a point plays, in sixty-four numbers: everybody is asked the same, and nothing is in them but how they differ from people in general. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { Copy, Live, MOMENTS, Net, OUT, SIGNS, compile, signature, sights, type Probe } from "../src/index";
import { somebody } from "./helpers";

const read = (f: string) => JSON.parse(readFileSync(join(import.meta.dirname, "..", f), "utf8"));
const net = new Net(read("weights/v1.json")), file = read("weights/moments.json") as { from: string; moments: string[] };
const probes: Probe[] = sights(net, file.moments);
const learned = (seed: number, day: number, ticks = 4000): Live => {
  const live = new Live({ weights: net });
  for (const r of somebody(seed, ticks, day)) live.step(r);
  return live;
};
const of = (live: Live) => signature((z) => (live.point.ask(z), live.point.lean()), probes);
const alike = (a: number[], b: number[]) => {
  let x = 0, y = 0, z = 0;
  a.forEach((v, i) => ((x += v * b[i]!), (y += v * v), (z += b[i]! * b[i]!)));
  return x / Math.sqrt(y * z);
};

test("the moments are 256, each can be read, they are of invented walkers, and the page has the same ones", () => {
  assert.equal(file.moments.length, MOMENTS);
  assert.equal(new Set(file.moments).size, MOMENTS, "a moment is there twice");
  assert.equal(probes.length, MOMENTS);
  assert.match(file.from, /invented/);
  assert.equal(readFileSync(join(import.meta.dirname, "../../../apps/web/public/brain/moments.json"), "utf8"), readFileSync(join(import.meta.dirname, "../weights/moments.json"), "utf8"));
});

test("somebody in general is nothing but zeros", () => {
  const nobody = signature(() => new Float32Array(OUT), probes);
  assert.equal(nobody.length, SIGNS);
  assert.ok(nobody.every((v) => Math.abs(v) < 1e-5), `${Math.max(...nobody.map(Math.abs))}`);
});

test("the same point gives the same numbers, small ones, and two people give two", () => {
  const a = learned(77, 1), one = of(a), t = performance.now(), again = of(a), took = performance.now() - t;
  assert.deepEqual(again, one);
  assert.ok(one.every((v) => Number.isFinite(v) && Math.abs(v) < 8), "outside of what Forenod takes");
  const size = Math.sqrt(one.reduce((s, v) => s + v * v, 0)), other = of(learned(78, 1));
  const gap = Math.sqrt(one.reduce((s, v, i) => s + (v - other[i]!) ** 2, 0));
  console.log(`  ${took.toFixed(0)} ms; ${size.toFixed(3)} from people in general, ${gap.toFixed(3)} from somebody else`);
  assert.ok(size > 0.01, "nothing of them is in it");
  assert.ok(gap > 0.2 * size);
  assert.ok(took < 2000);
});

test("how far two lie apart in it is how far their answers do: the signs lose little of it", () => {
  // two leanings that move one head each, worked out in full and through the signs
  const lean = (at: number, by: number) => { const l = new Float32Array(OUT); l[at] = by; return () => l; };
  const sizes = [0.5, 1, 2].map((by) => Math.sqrt(signature(lean(0, by), probes).reduce((s, v) => s + v * v, 0)));
  assert.ok(sizes[0]! < sizes[1]! && sizes[1]! < sizes[2]!, sizes.join(" "));
  const a = signature(lean(0, 1), probes), b = signature(lean(0, 1.1), probes), c = signature(lean(OUT - 1, 1), probes);
  assert.ok(alike(a, b) > 0.95);
  assert.ok(Math.abs(alike(a, c)) < 0.5, `${alike(a, c)}`);
});

test("the copy that a page can make gives the numbers the point gives", () => {
  const live = learned(77, 1, 6000), c = compile(live.point, net, live.held(48)), copy = new Copy(JSON.parse(JSON.stringify(c)), net);
  const a = of(live), b = signature((z) => copy.lean(z), probes);
  console.log(`  alike ${alike(a, b).toFixed(3)}`);
  assert.ok(alike(a, b) > 0.9);
});
