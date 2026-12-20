/** The copy of the point that may leave the device, and the points of invented villagers. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { Copy, History, Invented, Live, Net, OUT, Z, apart, apartAt, compile, describe as tell, guess, half, newEnc, newGuess, newSight, whole, CHI, THINGS, type Probe } from "../src/index";
import { somebody } from "./helpers";

const net = new Net(JSON.parse(readFileSync(join(import.meta.dirname, "../weights/v0.json"), "utf8")));
/** Every `step`th moment of somebody, as the network sees it. */
function moments(seed: number, day: number, ticks: number, step: number, from = 0): Probe[] {
  const out: Probe[] = [], h = new History();
  let i = 0;
  for (const r of somebody(seed, ticks, day)) {
    h.push(r);
    if (i++ % step || i < from) continue;
    const e = newEnc(), s = newSight(), chi = new Float32Array(THINGS * CHI);
    h.encode(r, e), net.see(e, r, s), tell(e, chi);
    out.push({ sight: s, chi });
  }
  return out;
}

test("half numbers come back as they went, as near as half numbers can", () => {
  const a = Float32Array.from([0, 1, -1, 0.1, -2.5, 1e-3, 65504, 1e-7, 3.14159, -0.0009765625]), b = whole(half(a));
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= Math.max(6e-8, Math.abs(v) * 0.0005), `${v} ${b[i]}`));
});

test("the copy answers as the point does on 1000 moments it was not fitted to, and holds none of them (section 14)", () => {
  const live = new Live({ weights: net });
  for (const r of somebody(77, 9000)) live.step(r);
  const t = performance.now(), c = compile(live.point, net, moments(77, 1, 4000, 10)), took = performance.now() - t;
  const fresh = moments(77, 2, 7000, 7), left = apart(live.point, new Copy(JSON.parse(JSON.stringify(c)), net), fresh), size = JSON.stringify(c).length;
  let far = 0;
  const p = newGuess(), q = newGuess();
  for (const m of fresh) live.point.ask(m.sight.zn), (far += apartAt(guess(m.sight, m.chi, live.point.lean(), p), guess(m.sight, m.chi, null, q), m.sight));
  console.log(`  ${live.point.n} moments became ${c.rank} directions, ${(size / 1024).toFixed(0)} KB, in ${took.toFixed(0)} ms; ${left.toFixed(4)} nats from the point on ${fresh.length} fresh moments (people in general: ${(far / fresh.length).toFixed(3)})`);
  assert.ok(fresh.length === 1000);
  assert.ok(left <= 0.01, `${left}`);
  assert.ok(far / fresh.length > 15 * left, "the copy must be the person and not people in general");
  const text = JSON.stringify(c);
  assert.ok(!text.includes("\"z\""));
});

test("a copy made on the second day leans by who they are and by how they are today, both (C122)", () => {
  const net = new Net(JSON.parse(readFileSync(join(import.meta.dirname, "../weights/v1.json"), "utf8"))), live = new Live({ weights: net }), tried: Probe[] = [];
  const day = (n: number, ticks: number) => {
    let i = 0;
    for (const r of somebody(77, ticks, n)) {
      live.step(r);
      if (i++ % 25 === 0) tried.push({ sight: structuredClone(live.now.sight), chi: live.now.chi.slice() });
    }
  };
  day(0, 6000);
  live.point.leave(8 * 3600);
  day(1, 4000);
  const { c, s } = live.point.place!, off = Math.hypot(...c.map((v, i) => v - s![i])), all = Math.hypot(...c);
  assert.ok(off > 0.05 * all, "today moved the place away from who they were this morning, or this test says nothing");
  const made = JSON.parse(JSON.stringify(compile(live.point, net, tried.slice(-128)))), fresh = tried.filter((_, i) => i % 2).slice(-100);
  const copy = new Copy(made, net), left = apart(live.point, copy, fresh);
  // the same copy with only what stays in it
  const only = apart(live.point, new Copy({ ...made, place: half(s!) }, net), fresh);
  console.log(`  ${made.rank} directions, ${(JSON.stringify(made).length / 1024).toFixed(1)} KB; ${left.toFixed(4)} nats from the point, ${only.toFixed(4)} without today`);
  whole(made.place).forEach((v, i) => assert.ok(Math.abs(v - c[i]) <= 1e-3 * Math.max(1e-3, Math.abs(c[i])), "the place in it is the sum of the two"));
  assert.ok(left <= 0.01 && left < only, `${left} ${only}`);
});

test("an invented villager is the same one everywhere, and nobody else", () => {
  const a = new Invented("drurnscree/7", net), b = new Invented("drurnscree/7", net), c = new Invented("drurnscree/8", net);
  const z = moments(5, 0, 400, 40).map((m) => m.sight.zn);
  let same = 0, other = 0;
  for (const v of z) {
    const x = a.lean(v).slice(), y = b.lean(v).slice(), w = c.lean(v);
    for (let i = 0; i < OUT; i++) (same += Math.abs(x[i] - y[i])), (other += Math.abs(x[i] - w[i]));
  }
  assert.equal(same, 0);
  assert.ok(other / (z.length * OUT) > 0.2);
});

test("drawn at random they lean alike in moments alike, as the kernel says", () => {
  const probes = moments(5, 0, 1200, 60).map((m) => m.sight.zn.slice()), n = 400, l2 = net.hyper.l2;
  const people = Array.from({ length: n }, (_, i) => new Invented("t" + i, net, { everywhere: 0, here: 1 }));
  const at = people.map((p) => probes.map((z) => p.lean(z).slice()));
  let worst = 0;
  for (let i = 0; i < probes.length; i += 3)
    for (let j = 0; j < probes.length; j += 4) {
      let d = 0, s = 0;
      for (let k = 0; k < Z; k++) d += (probes[i][k] - probes[j][k]) ** 2;
      for (const p of at) for (let c = 0; c < OUT; c++) s += p[i][c] * p[j][c];
      worst = Math.max(worst, Math.abs(s / (n * OUT) - Math.exp(-d / (2 * l2))));
    }
  console.log(`  furthest from the kernel: ${worst.toFixed(3)} (256 waves)`);
  assert.ok(worst < 0.2);
});

test("nothing is said to be known where no other point was there to be beaten; a copy of one will do, and the network may bring it", () => {
  const another = new Live({ weights: net });
  for (const r of somebody(81, 3000)) another.step(r);
  const copy = JSON.parse(JSON.stringify(compile(another.point, net, moments(81, 1, 2000, 20))));
  const go = (o: { weights: Net; other?: unknown }) => {
    const said: number[][] = [], live = new Live({ ...(o as { weights: Net }), onScore: (q, all) => void (q === "body" && said.push([...all])) });
    for (const r of somebody(82, 900)) live.step(r);
    const far = said.reduce((s, a) => s + Math.abs(a[3] - a[1]), 0) / said.length;
    // then twenty minutes, and nothing before them, in which it beat all three by a bit each time
    live.score.restore(new Float64Array(0));
    for (let t = 100; t < 1300; t += 3) live.score.add(0, [1, 2, 2, 2], [1, 2, 2, 2], t);
    return { knows: live.report().knows.body, rule: live.score.knows("body"), far, said };
  };
  const brings = new Net({ ...net.weights, other: copy });
  const none = go({ weights: net }), lent = go({ weights: net, other: another.point.save(net.version) }), brought = go({ weights: brings }), sent = go({ weights: brings, other: null });
  assert.ok(none.rule && !none.knows && sent.rule && !sent.knows, "nobody to compare with, nothing claimed");
  assert.ok(lent.knows && brought.knows);
  assert.ok(none.far === 0 && lent.far > 0.01, "without another point its column is people in general once more");
  const off = lent.said.reduce((s, a, i) => s + Math.abs(a[3] - brought.said[i][3]), 0) / lent.said.length;
  // a thirtieth of the difference between two answers (KL_SHARE) is about a sixth to a half of it in single surprises: one goes as the square of the other
  assert.ok(off < 0.5 * lent.far, `the copy stands in for the point: ${off} against ${lent.far}`);
});
