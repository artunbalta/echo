import test from "node:test";
import assert from "node:assert/strict";
import { ASKED, HZ, Live, PACKED, SOURCE, T, blankWeights, newTick, noGoal, pack, rng, toldOf, unpack, newGuess, newTruth, bitsBody, whichBody } from "../src/index";
import { somebody } from "./helpers";

const W = blankWeights(3);
W.hyper = { l2: 0.15, s2: 1, slow: 0.25, fast: 0.05, every: 0.04, act: 1, goal: 1, people: 1 };

test("the surprise falls below that of people in general while somebody plays, and every question is answered", () => {
  const live = new Live({ weights: W, rand: rng(1) });
  for (const r of somebody(5, 6 * 60 * HZ)) live.step(r);
  const r = live.report();
  assert.equal(r.ticks, 6 * 60 * HZ);
  assert.ok(r.asked.body.all.n > 3500 && r.asked.eye.all.n > 3500 && r.asked.act.all.n > 100 && r.asked.goal.all.n > 250, JSON.stringify(ASKED.map((q) => r.asked[q].all.n)));
  for (const q of ["body", "eye", "goal"] as const) assert.ok(r.asked[q].all.me < r.asked[q].all.general - 0.3, `${q} ${JSON.stringify(r.asked[q].all)}`);
  assert.ok(r.moments > 5 && r.curve.me.length >= 35);
});

test("a moment is scored before anything is learned from it", () => {
  // two lives see the same ticks; one is told of the last moment only after its score is read
  const a = new Live({ weights: W, rand: rng(1) });
  const scores: number[] = [];
  const b = new Live({ weights: W, rand: rng(1), onScore: (q, all) => void (q === "body" && scores.push(all[0])) });
  const said: number[] = [];
  let i = 0;
  for (const r of somebody(6, 400)) {
    a.step(r), b.step(r);
    // what A says now about this moment is what must be scored ten ticks from now
    said.push(a.now.me.a[0]);
    i++;
  }
  assert.equal(scores.length, i - HZ);
  assert.ok(scores.every(Number.isFinite) && said.every((p) => p > 0 && p < 1));
});

test("nothing the echo does moves the point: an hour of it, and the hash is the same (T8)", () => {
  const live = new Live({ weights: W, rand: rng(2) });
  for (const r of somebody(8, 3 * 60 * HZ)) live.step(r);
  const before = live.point.hash(), ticks = live.point.seen;
  let n = 0;
  for (const r of somebody(9, 60 * 60 * HZ, 1, SOURCE.echo)) {
    r[T.t] += 180;
    live.step(r);
    if (n++ % 5 === 0) live.decide(noGoal());
  }
  assert.equal(live.point.hash(), before);
  assert.equal(live.point.seen, ticks);
});

test("nobody there: nothing is learned and nothing is scored", () => {
  const live = new Live({ weights: W });
  for (const r of somebody(8, 600, 0, SOURCE.away)) live.step(r);
  assert.equal(live.point.n, 0);
  assert.equal(live.report().asked.body.all.n, 0);
});

test("taking the body back counts double for ten seconds", () => {
  const go = (echo: boolean) => {
    const live = new Live({ weights: W, rand: rng(3) });
    let i = 0;
    for (const r of somebody(12, 200)) {
      r[T.source] = echo && i < 60 ? SOURCE.echo : i < 60 ? SOURCE.away : SOURCE.person;
      i++;
      live.step(r);
      if (i === 90) break;
    }
    return live.point.every.reduce((s, v) => s + Math.abs(v), 0);
  };
  const plain = go(false), back = go(true);
  assert.ok(back > plain * 1.25, `${back} ${plain}`);
});

test("saved and opened again it is the same point, and goes on from there", () => {
  const a = new Live({ weights: W, rand: rng(4), raw: true });
  const rows = [...somebody(21, 4 * 60 * HZ)].map((r) => r.slice());
  for (const r of rows.slice(0, 1800)) a.step(r);
  a.point.leave();
  const b = new Live({ weights: W, rand: rng(4), raw: true, saved: a.save() });
  assert.equal(b.point.hash(), a.point.hash());
  assert.equal(b.report().asked.body.all.n, a.report().asked.body.all.n);
  for (const r of rows.slice(1800)) b.step(r);
  assert.ok(b.point.seen === rows.length);
});

test("a kept point tells how well it knew them without its network, and the same as the live one did", () => {
  const a = new Live({ weights: W, rand: rng(3) });
  for (const r of somebody(5, 12 * 60 * HZ)) a.step(r);
  const { ticks, seconds, asked, recent, knows, curve } = a.report();
  assert.deepEqual(toldOf(a.save()), { ticks, seconds, asked, recent, knows, curve });
  assert.ok(ticks === 12 * 60 * HZ && curve.me.length >= 70);
  // where nobody else's point was there to be beaten it may not be said to know them, not even by its own file
  const b = new Live({ weights: W, rand: rng(3), other: null });
  for (const r of somebody(5, 60 * HZ)) b.step(r);
  assert.ok(Object.values(toldOf(b.save())!.knows).every((k) => !k));
});

test("under a new shared network the moments are read again, not guessed", () => {
  const a = new Live({ weights: W, raw: true });
  for (const r of somebody(21, 1500)) a.step(r);
  const other = { ...blankWeights(9), version: "another", hyper: W.hyper };
  const b = new Live({ weights: other, raw: true, saved: a.save() });
  assert.equal(b.point.n, a.point.n);
  assert.notDeepEqual(b.point.z.slice(0, 64), a.point.z.slice(0, 64));
  const c = new Live({ weights: other, saved: new Live({ weights: W, saved: a.save() }).save() });
  assert.equal(c.point.n, 0, "without what the moments looked like nothing is claimed");
});

test("how well an earlier network guessed is not said of a new one", () => {
  const a = new Live({ weights: W, raw: true });
  for (const r of somebody(21, 1500)) a.step(r);
  const b = new Live({ weights: { ...blankWeights(9), version: "another", hyper: W.hyper }, raw: true, saved: a.save() });
  assert.ok(a.report().asked.body.all.n > 1000);
  assert.deepEqual([b.report().ticks, b.report().asked.body.all.n, b.report().curve.n.length], [1500, 0, 0]);
});

test("a record read again gives the same point, number for number", () => {
  const rows: ArrayBuffer[] = [];
  const a = new Live({ weights: W }), b = new Live({ weights: W });
  for (const r of somebody(31, 900)) {
    const d = new DataView(new ArrayBuffer(PACKED));
    pack(r, d);
    rows.push(d.buffer as ArrayBuffer);
    a.tick(d);
  }
  for (const x of rows) b.tick(new DataView(x));
  assert.equal(a.point.hash(), b.point.hash());
  const back = newTick();
  unpack(new DataView(rows[5]), 0, back);
  assert.ok(back[T.n] > 0);
});

test("a tick of the whole loop costs a few milliseconds at most, with 512 moments held", () => {
  const live = new Live({ weights: { ...W, hyper: { ...W.hyper, l2: 0.004 } }, rand: rng(5), raw: true });
  const rows = [...somebody(41, 3000)].map((r) => r.slice());
  for (const r of rows.slice(0, 2000)) live.step(r);
  const t0 = performance.now();
  for (const r of rows.slice(2000)) live.step(r);
  const ms = (performance.now() - t0) / 1000;
  assert.ok(ms < 4, `${ms.toFixed(2)} ms a tick, ${live.point.n} moments`);
  console.log(`# ${ms.toFixed(2)} ms a tick with ${live.point.n} moments, ${live.net.size} numbers in the shared network`);
});

test("at a change the question is which change: saying \"change!\" all the time gains nothing there (8.3)", () => {
  // two who agree on which change is likely and differ only in how often they expect one
  const calm = newGuess(), nervous = newGuess(), t = newTruth();
  calm.a.fill(0), nervous.a.fill(0);
  calm.a[0] = 0.9, calm.a[1] = 0.08, calm.a[2] = 0.02;
  nervous.a[0] = 0.5, nervous.a[1] = 0.4, nervous.a[2] = 0.1;
  t.a = 1, t.jump = 0, calm.jump = nervous.jump = 0.5;
  assert.ok(bitsBody(nervous, t) < bitsBody(calm, t) - 1, "the whole guess, read at changes alone, flatters the nervous one");
  assert.ok(Math.abs(whichBody(nervous, t, 0) - whichBody(calm, t, 0)) < 1e-3, "which change it was does not");
  // and nothing is lost: when, plus which, is the whole
  const whole = -Math.log2(calm.a[1]), when = -Math.log2(1 - calm.a[0]);
  assert.ok(Math.abs(when + whichBody(calm, t, 0) - whole) < 1e-6);
});

test("the clock of the scores is the clock of play: ten minutes are sixty stretches, whatever is answered late", () => {
  const live = new Live({ weights: W, rand: rng(4) });
  for (const r of somebody(12, 10 * 60 * HZ)) live.step(r);
  assert.ok(Math.abs(live.score.stretches.length - 60) <= 1, `${live.score.stretches.length}`);
  assert.ok(live.report().asked.goal.all.n > 300);
});
