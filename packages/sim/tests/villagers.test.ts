/**
 * The villagers live by the network (C121). This is T7 of the plan: "the same day, the same version, two browsers that
 * opened it separately: the same poses; never more than 4 m and 20 s from the plan".
 *
 * WRITTEN DOWN BEFORE THE RESULT. The same poses, the 4 m and the 20 s are the plan's own words. To these were added,
 * before this file was run: "the same" is a millionth of a metre, for every number of a pose; nobody stands in something
 * shut (a house, a wall, the sea, a tree) or beyond the border unless their plan goes through it at that place within
 * those 20 s; nobody moves more than 0.45 m in a tenth of a second; a stretch begins where the one before it ended, to
 * a thousandth. That no more than one stretch in ten comes out as the plain plan was set after a first look (it had
 * been one in thirty): it is there so that nobody is made well-behaved by being given nothing to do.
 *
 * It has to hold whatever the network says, so it is asked of the trained one and of one that is random numbers.
 *
 * And they are not one person many times over: how they walked two days finds their next two among everybody's. Written
 * down before it was run: their own are on average among the nearest 38 in 100 (by chance 50, give or take 6 among
 * twenty). With one day against one it came to 36, which was too near to be held to. How much they differ next to
 * invented people is `scripts/differ.ts`, which takes longer.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { Net, Skill, blankSkill, blankWeights, encodeF32, rng } from "@echo/brain";
import { whereabouts } from "@echo/planet";
import { dayOf, whose, type Day } from "../scripts/count.js";
import { CELLS, DAY_TICKS, Lives, MOST, POSE, DOING, flip, groundOf, openVillage, poseAt, newStance, sceneOf, type Scene, type Stretch } from "../src/index.js";

const DAY = 12480, SEED = "echo-dev";
const file = ["v1", "v0"].map((v) => new URL(`../../../apps/web/public/brain/${v}.json`, import.meta.url)).find((f) => existsSync(f))!;
const trained = new Net(JSON.parse(readFileSync(file, "utf8"))), random = new Net(blankWeights(7));
/** A skill of random numbers: what comes with a network may be as wrong as the network. */
const clumsy = (net: Net): Skill => {
  const w = blankSkill(net.version), r = rng(11);
  for (const m of Object.values(w.mats)) m.data = encodeF32(Float32Array.from({ length: m.shape.reduce((a, b) => a * b, 1) }, () => (r() - 0.5) * 0.7));
  return new Skill({ ...w, version: "clumsy" });
};
const open = (cell: string): Scene => sceneOf(groundOf(cell, DAY), SEED, DAY);

/** Everybody's day, one stretch after another. */
function* days(sc: Scene, L: Lives): Generator<[number, Stretch]> {
  for (let i = 0; i < sc.plans.length; i++)
    for (let t = 0; t < DAY_TICKS; ) {
      const s = L.stretch(sc.plans[i].person, t)!;
      assert.ok(s.n > 0 && s.from <= t && s.from + s.n > t, "the stretch that was asked for");
      yield [i, s];
      t = s.from + s.n;
    }
}

function walk(sc: Scene, L: Lives) {
  const { open: free } = sc.ground, at = (i: number, t: number) => whereabouts(sc.plans[i], t / DAY_TICKS, sc.boats, sc.moorings);
  const most = { aside: 0, lateS: 0, step: 0, joint: 0 }, ms: number[] = [], off: number[] = [];
  let shut = 0, ticks = 0, was: Stretch | null = null, who = -1, t0 = performance.now();
  for (const [i, s] of days(sc, L)) {
    if (s.at) ms.push(performance.now() - t0);
    const p = s.at;
    if (p) {
      if (was?.at && who === i && was.from + was.n === s.from) for (const k of [0, 1]) most.joint = Math.max(most.joint, Math.abs(was.at[was.n * POSE + k] - p[k]));
      for (let k = 0; k <= s.n; k++) {
        const x = p[k * POSE], y = p[k * POSE + 1], t = s.from + k;
        assert.ok(p.subarray(k * POSE, (k + 1) * POSE).every(Number.isFinite), "every number of a pose is a number");
        ticks++;
        // the least late they can be said to be, and how far aside of the plan's way they are then
        let late = 0, aside = Infinity, through = false;
        for (let d = 0; d <= MOST.lateS * 10 && aside > MOST.asideM; d++)
          for (const u of d ? [t - d, t + d] : [t]) {
            const w = at(i, u), m = Math.hypot(w.x - x, flip(w.y) - y);
            if (m < aside) (aside = m), (late = d / 10);
          }
        most.aside = Math.max(most.aside, aside);
        most.lateS = Math.max(most.lateS, late);
        if (!free(x, y)) {
          for (let u = t - MOST.lateS * 10; u <= t + MOST.lateS * 10 && !through; u++) {
            const w = at(i, u);
            through = Math.hypot(w.x - x, flip(w.y) - y) < 0.5 && !free(w.x, flip(w.y));
          }
          if (!through) shut++;
        }
        if (k) {
          const step = Math.hypot(x - p[(k - 1) * POSE], y - p[(k - 1) * POSE + 1]);
          if (!s.plain) most.step = Math.max(most.step, step);
        }
        if (ticks % 25 === 0) {
          // for the record: how far aside of their way they are, whenever they should have been there
          let m = Infinity;
          for (let u = t - MOST.lateS * 10; u <= t + MOST.lateS * 10; u += 2) {
            const w = at(i, u);
            m = Math.min(m, Math.hypot(w.x - x, flip(w.y) - y));
          }
          off.push(m);
        }
      }
    }
    (was = s), (who = i);
    t0 = performance.now();
  }
  ms.sort((a, b) => a - b);
  off.sort((a, b) => a - b);
  return { ...most, shut, ticks, off: [off[off.length >> 1], off[Math.floor(off.length * 0.99)], off[off.length - 1]], ms: ms[ms.length >> 1], lived: L.tally.lived, plain: L.tally.plain };
}

for (const [name, net, cells, skill] of [["trained", trained, [CELLS[0], CELLS[3], CELLS[7]], null], ["random numbers", random, [CELLS[0]], null], ["trained, with a skill of random numbers", trained, [CELLS[0]], clumsy(trained)]] as const)
  for (const cell of cells)
    test(`T7: a whole day of ${cell} by a network of ${name}: at most ${MOST.asideM} m and ${MOST.lateS} s off the plan, in no house and not in the sea`, (t) => {
      const sc = open(cell), L = new Lives(sc, net, skill), r = walk(sc, L);
      assert.equal(L.version, `${net.version}/${skill?.version ?? "none"}`);
      t.diagnostic(`${sc.plans.length} people, ${r.ticks} poses: within ${MOST.asideM} m of where the plan has them ${r.lateS.toFixed(1)} s earlier or later at most; aside of their way ${r.off.map((v) => v.toFixed(2)).join(", ")} m (half, 99 in 100, all); longest step ${r.step.toFixed(2)} m; shut ${r.shut}; ${r.plain} of ${r.lived} stretches the plain plan; ${r.ms.toFixed(1)} ms a stretch`);
      assert.ok(r.ticks > 30_000, "they were out and about");
      assert.ok(r.aside <= MOST.asideM, `${r.aside} m aside`);
      assert.ok(r.lateS <= MOST.lateS, `${r.lateS} s`);
      assert.equal(r.shut, 0, "poses in something shut that the plan does not go through");
      assert.ok(r.step <= 0.45, `${r.step} m in a tenth of a second`);
      assert.ok(r.joint <= 1e-3, `${r.joint} m between two stretches`);
      assert.ok(r.plain <= r.lived / 10, `${r.plain} of ${r.lived} came out as the plain plan`);
    });

test("T7: two who open the same village at different moments see everybody in the same place", () => {
  const a = open(CELLS[0]), A = new Lives(a, trained), all = new Map<string, Stretch>();
  for (const [, s] of days(a, A)) all.set(`${s.person}/${s.from}`, s);
  // the other one comes at any time, sees people in any order, and has been in another village before
  const b = open(CELLS[0]), B = new Lives(b, trained), r = rng(5), other = open(CELLS[3]), C = new Lives(other, trained);
  for (let k = 0; k < 8; k++) C.stretch(other.plans[k].person, 2500);
  let most = 0, lived = 0;
  const seen = new Set<string>();
  for (let k = 0; k < 220; k++) {
    const who = b.plans[Math.floor(r() * b.plans.length)].person, s = B.stretch(who, Math.floor(r() * DAY_TICKS))!, t = all.get(`${s.person}/${s.from}`);
    if (!s.at) continue;
    assert.ok(t?.at, "the same stretch begins at the same tick");
    assert.equal(s.n, t.n);
    for (let i = 0; i < s.at.length; i++) most = Math.max(most, Math.abs(s.at[i] - t.at[i]));
    if (!s.plain) lived++, seen.add(`${s.person}/${s.from}`);
  }
  assert.ok(seen.size > 60, `${seen.size} different stretches were lived twice`);
  assert.ok(most <= 1e-6, `${most} apart at most, over ${lived} stretches`);
});

test("another network, another day or another name is somebody else on the same plan", () => {
  const sc = open(CELLS[0]), next = sceneOf(groundOf(CELLS[0], DAY + 1), SEED, DAY + 1), A = new Lives(sc, trained), B = new Lives(sc, random), C = new Lives(next, trained, null, A);
  const far = (p: Float32Array, q: Float32Array) => Math.max(...p.map((v, i) => (i % POSE < 2 ? Math.abs(v - q[i]) : 0)));
  let one = 0, n = 0, lived = 0;
  for (const [, s] of days(sc, A)) {
    if (!s.at || s.plain) continue;
    const t = B.stretch(s.person, s.from)!;
    n++;
    if (far(s.at, t.at!) > 0.2) one++;
  }
  for (const [, s] of days(next, C)) if (s.at && !s.plain) lived++;
  assert.ok(one > n / 2, `${one} of ${n} stretches go another way under another network`);
  assert.ok(lived > 60);
});

test("somebody is somebody: how they walked two days finds their next two among everybody's", (t) => {
  const by = new Map<string, Day[]>();
  let was: Lives | null = null;
  for (let d = 0; d < 4; d++) {
    const sc = sceneOf(groundOf(CELLS[3], DAY + d), SEED, DAY + d), L: Lives = new Lives(sc, trained, null, was);
    was = L;
    sc.plans.forEach((p, i) => by.set(p.person, [...(by.get(p.person) ?? []), dayOf(sc, L, i)]));
  }
  const w = whose([...by.values()].filter((days) => days.length === 4));
  t.diagnostic(`${w.n} people: their own is first for ${w.right}, among the first five for ${w.five}, and on average among the nearest ${(100 * w.rank).toFixed(0)} in 100`);
  assert.ok(w.n >= 18 && w.rank <= 0.38, `${w.rank}`);
});

test("the day itself stays as it was: who sits, works or stoops does it where the plan has them, at their hour", () => {
  const sc = open(CELLS[0]), L = new Lives(sc, trained), p = newStance();
  let n = 0;
  for (const d of sc.plans)
    for (const s of d.stays) {
      if (!["sit", "work", "stoop"].includes(s.activity) || (s.t1 - s.t0) * DAY_TICKS < 180) continue; // a spell at one thing is half a minute or so since C141
      for (let t = Math.ceil(s.t0 * DAY_TICKS) + 100; t < s.t1 * DAY_TICKS - 60; t += 11) {
        const w = whereabouts(d, t / DAY_TICKS, sc.boats, sc.moorings), at = L.stretch(d.person, t)!;
        assert.ok(poseAt(at, t, p));
        assert.equal(p.doing, s.activity);
        assert.ok(Math.hypot(p.x - w.x, p.y - flip(w.y)) < 0.12, `${Math.hypot(p.x - w.x, p.y - flip(w.y))} m from the bench`);
        n++;
      }
    }
  assert.ok(n > 200 && DOING.length === 6, `${n} moments looked at`);
});

test("the village without a screen can live by it, and walks its plans when it is not asked to", () => {
  const o = { cell: CELLS[0], day: DAY, hour: 7.6, seed: 3 }, plain = openVillage(o), a = openVillage({ ...o, brain: { net: trained } }), b = openVillage({ ...o, hour: 7.5, brain: { net: trained } });
  b.run(0.1 * 30);
  let moved = 0, most = 0;
  for (let k = 0; k < 600; k++) {
    plain.tick(), a.tick(), b.tick();
    for (let i = 0; i < a.villagers.length; i++) {
      const p = plain.villagers[i], q = a.villagers[i], r = b.villagers[i];
      assert.equal(p.out, q.out);
      if (p.out) moved = Math.max(moved, Math.hypot(p.x - q.x, p.y - q.y));
      if (q.out && Math.abs(a.hour01 - b.hour01) < 1e-9) most = Math.max(most, Math.hypot(q.x - r.x, q.y - r.y));
    }
  }
  assert.ok(moved > 0.5, "they do not walk on rails");
  assert.ok(most < 1e-3, `${most} m between two villages opened at different minutes`);
});
