/**
 * How people live their days (`lib/living.ts`, `lib/day.ts`, `lib/company.ts`, DECISIONS C141): each at their own hour and for
 * their own reason, out of what they need and who they are; and still one day, the same for everybody who looks at it.
 *
 * Run:  node --import tsx --test packages/planet/tests/living.test.ts
 */
import test from "node:test";
import assert from "node:assert/strict";

import type { LifeChange } from "../lib/changes.js";
import { SCHEDULE, dayPlans, doingAt, doorOf, whereabouts, type DayPlan } from "../lib/schedule.js";
import { ageYears, settlementAt, type Settlement, type SettlementGeography } from "../lib/society.js";
import { WORLD_DAY_S } from "../lib/worldclock.js";
import { villagePlan, type VillageGround, type VillagePlan, type VillageSite } from "../lib/village.js";

const SEED = "echo-planet-0001";
const COAST: SettlementGeography = { habitability: 0.9, arable: 0.25, coastal: 0.95, wooded: 0.2, mountain: 0.05, tradeAccess: 0.7 };
const VALLEY: SettlementGeography = { habitability: 0.95, arable: 0.8, coastal: 0.05, wooded: 0.4, mountain: 0.1, tradeAccess: 0.6 };
const slope = (x: number, y: number) => 14 - 0.03 * x + 1.5 * Math.sin(y / 37);
const SHORE: VillageGround = { heightAt: slope, standable: (x, y) => slope(x, y) > 0 && Math.hypot(x, y) < 900 };
const INLAND: VillageGround = { heightAt: (x, y) => 20 + 2 * Math.sin(x / 50) * Math.cos(y / 60), standable: (x, y) => Math.hypot(x, y) < 900 };
const DAYS = [-2, -1, 0];

interface Lived {
  s: Settlement;
  plan: VillagePlan;
  day: number;
  age: Map<string, number>;
  of: ReturnType<typeof dayPlans>;
}
const lived: Lived[] = [];
for (const [key, geo, ground, site] of [
  ["c", COAST, SHORE, { origin: { x: 0, y: 0 }, shore: { x: 467, y: 0 } }],
  ["v", VALLEY, INLAND, { origin: { x: 0, y: 0 }, shore: null }],
] as [string, SettlementGeography, VillageGround, VillageSite][]) {
  for (let i = 0, n = 0; i < 200 && n < 5; i++) {
    const s = settlementAt(SEED, `living-${key}-${i}`, geo, 0), plan = s && villagePlan(s, ground, site);
    if (!s || !plan || s.people.filter((p) => p.birthDay <= 0 && p.deathDay > 0).length < 14) continue;
    n++;
    for (const day of DAYS) lived.push({ s, plan, day, age: new Map(s.people.map((p) => [p.id, ageYears(p, day)])), of: dayPlans(s, plan, day) });
  }
}
const secs = (t: number) => t * WORLD_DAY_S;
const mean = (a: readonly number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const at = (l: Lived, d: DayPlan, t: number) => whereabouts(d, t, l.of.boats, l.of.moorings);
/** The walks that take somebody somewhere, and not a step from the door to the broom. */
const walks = (d: DayPlan) => d.legs.filter((q) => secs(q.t1 - q.t0) > 4);

test("C141: the village does not walk as one: not at any one moment, nor out of its doors together", () => {
  assert.equal(lived.length, 30);
  const worst: number[] = [], start: number[] = [], out: number[] = [];
  for (const l of lived) {
    const n = l.of.plans.length;
    let most = 0;
    for (let q = 0; q < 360; q++) most = Math.max(most, l.of.plans.filter((d) => at(l, d, (q + 0.5) / 360).activity === "walk").length / n);
    worst.push(most);
    const go = l.of.plans.flatMap((d) => walks(d).map((q) => secs(q.t0))).sort((a, b) => a - b);
    let m = 0;
    for (let i = 0, j = 0; j < go.length; j++) {
      while (go[j] - go[i] > 10) i++;
      m = Math.max(m, j - i + 1);
    }
    start.push(m / n);
    const first = l.of.plans.map((d) => secs(Math.min(...d.legs.map((q) => q.t0)))).filter((t) => t > 0.15 * WORLD_DAY_S && t < 0.42 * WORLD_DAY_S).sort((a, b) => a - b);
    out.push(first[Math.floor(first.length * 0.9)] - first[Math.floor(first.length * 0.1)]);
  }
  // Before C141: 82% of a village on its feet at its worst moment, half of it setting off within ten seconds, all out in 21.
  assert.ok(mean(worst) < 0.65, `at the worst moment of a day ${(100 * mean(worst)).toFixed(0)}% are walking`);
  assert.ok(mean(start) < 0.35, `${(100 * mean(start)).toFixed(0)}% set off within the same ten seconds`);
  assert.ok(mean(out) > 55, `they leave the house within ${mean(out).toFixed(0)} seconds of each other`);
});

test("C141: no two of a village have the same day, and nobody has the same day twice", () => {
  const shape = (d: DayPlan) => d.doings.map((q) => q.what).join(" ");
  let same = 0, pairs = 0, again = 0, days = 0;
  for (const [i, l] of lived.entries()) {
    const grown = l.of.plans.filter((d) => l.age.get(d.person)! >= 13 && d.boat === null);
    for (let a = 0; a < grown.length; a++) for (let b = a + 1; b < grown.length; b++, pairs++) if (shape(grown[a]) === shape(grown[b])) same++;
    const before = lived[i - 1]?.s === l.s ? lived[i - 1] : null;
    for (const d of before ? grown : []) {
      const then = before!.of.plans.find((q) => q.person === d.person);
      if (then) (days++, (again += shape(then) === shape(d) ? 1 : 0));
    }
  }
  assert.ok(pairs > 1000 && days > 200, `${pairs} pairs, ${days} days`);
  assert.ok(same / pairs < 0.01, `${same} of ${pairs} pairs did the same things in the same order`);
  assert.ok(again / days < 0.03, `${again} of ${days} did today what they did yesterday, in the same order`);
});

test("C141: a day is told whole, from midnight to midnight, and what is told is what is walked", () => {
  let looked = 0;
  for (const l of lived)
    for (const d of l.of.plans) {
      assert.ok(d.doings.length > 0 && d.doings[0].t0 <= 1e-9 && d.doings.at(-1)!.t1 >= 1 - 1e-9, `${d.person} has hours nobody can tell`);
      for (let i = 1; i < d.doings.length; i++) assert.ok(Math.abs(d.doings[i].t0 - d.doings[i - 1].t1) < 1e-6, `${d.person}: a gap in the telling`);
      for (let q = 0; q < 48; q++) {
        const t = (q + 0.37) / 48, now = d.doings[doingAt(d, t)], w = at(l, d, t);
        assert.ok(now.t0 <= t && t < now.t1);
        if (now.what === "sea" && now.where === "boat" && w.boat === null) assert.equal(w.activity === "row" || w.activity === "fish", false);
        if (w.activity === "play") assert.ok(["play", "company", "lesson", "circle"].includes(now.what), `${d.person} plays, and tells it as ${now.what}`);
        if (w.activity === "stoop") assert.ok(!["bed", "nap", "meal", "supper", "bench", "circle", "call"].includes(now.what), `${d.person} bends to work, and tells it as ${now.what}`);
        // On the way to it, or at their own door on the way in.
        if (now.what === "bed" && w.visible && w.activity !== "walk") assert.ok(d.stays.some((x) => t >= x.t0 && t < x.t1 && secs(x.t1 - x.t0) < 5), `${d.person} is in bed, out of doors`);
        looked++;
      }
    }
  assert.ok(looked > 20_000, `${looked} looks`);
});

test("C141: everybody eats and sleeps, water comes to the houses, and the old and the young do not work like the grown", () => {
  let grown = 0, ate = 0, water = 0, houses = 0;
  const kinds = new Set<string>();
  for (const l of lived) {
    houses += new Set(l.of.plans.filter((d) => l.age.get(d.person)! >= 13).map((d) => l.s.people.find((p) => p.id === d.person)!.household)).size;
    for (const d of l.of.plans) {
      const has = (...what: string[]) => d.doings.some((q) => what.includes(q.what)), age = l.age.get(d.person)!;
      for (const q of d.doings) kinds.add(q.what);
      assert.ok(has("bed", "watch"), `${d.person} neither sleeps nor watches`);
      if (has("water")) water++;
      if (age < 13) assert.ok(!has("sea", "goats", "market"), `a child of ${age.toFixed(0)} at ${d.doings.map((q) => q.what).join(" ")}`);
      else {
        grown++;
        if (has("meal", "supper")) ate++;
      }
    }
  }
  assert.ok(ate / grown > 0.93, `${ate} of ${grown} ate`);
  assert.ok(water / houses > 0.4, `${water} went for water, of ${houses} houses`);
  for (const what of ["work", "water", "wood", "washing", "hens", "sweep", "meal", "supper", "bench", "stroll", "play", "call", "met", "company", "rest"]) assert.ok(kinds.has(what), `nobody in ${lived.length} days: ${what}`);
});

test("C141: whoever has a trade is at it for part of the day: the field is not left for the sweeping", () => {
  let days = 0, none = 0, all = 0;
  for (const l of lived)
    for (const d of l.of.plans) {
      const age = l.age.get(d.person)!;
      if (age < 16 || age >= SCHEDULE.elderYears || d.doings.some((q) => q.what === "gathering" || q.what === "visit")) continue;
      const worked = d.doings.filter((q) => ["work", "goats", "sea", "lesson", "market", "watch"].includes(q.what)).reduce((n, q) => n + secs(q.t1 - q.t0), 0);
      days++;
      all += worked;
      if (worked < 30) none++;
    }
  // Before the day could run on for it, one in eight of the farmers never got to the field.
  assert.ok(days > 400, `${days} days`);
  assert.ok(none / days < 0.05, `${none} of ${days} did no work at all`);
  assert.ok(all / days > 110, `${(all / days).toFixed(0)} seconds of work a day`);
});

test("C141: two who talk are both there, face each other, and tell it alike", () => {
  let met = 0, calls = 0, home = 0;
  for (const l of lived) {
    const by = new Map(l.of.plans.map((d) => [d.person, d]));
    for (const d of l.of.plans)
      for (const q of d.doings) {
        if (q.what === "met") {
          const other = by.get(q.who[0])!, t = (q.t0 + q.t1) / 2, a = at(l, d, t), b = at(l, other, t);
          assert.ok(["met", "call"].includes(other.doings[doingAt(other, t)].what), `${d.person} talks to ${q.who[0]}, who does not know it`);
          assert.deepEqual(other.doings[doingAt(other, t)].who, [d.person]);
          const m = Math.hypot(a.x - b.x, a.y - b.y);
          assert.ok(m > 0.5 && m < 3, `they talk from ${m.toFixed(1)} m`);
          const off = Math.abs(Math.atan2(Math.sin(a.heading - Math.atan2(b.y - a.y, b.x - a.x)), Math.cos(a.heading - Math.atan2(b.y - a.y, b.x - a.x))));
          assert.ok(off < 0.7, `one of them looks ${off.toFixed(1)} rad away`);
          met++;
        }
        if (q.what === "call") {
          calls++;
          // Called on, they are at home to be called on: seen at the other's side, some way into the visit.
          const other = by.get(q.who[0]), t = q.t0 + (q.t1 - q.t0) * 0.85, a = at(l, d, t), b = other && at(l, other, t);
          if (b && Math.hypot(a.x - b.x, a.y - b.y) < 4) home++;
        }
      }
  }
  assert.ok(met > 20 && calls > 20, `${met} words on the way, ${calls} calls`);
  assert.ok(home / calls > 0.9, `${home} of ${calls} found who they came for`);
});

test("C141: nobody stands in a doorway, nor in the place of somebody of their own house", () => {
  let stood = 0, inDoor = 0, onto = 0;
  for (const l of lived) {
    const doors = l.plan.plots.map(doorOf);
    for (let q = 0; q < 180; q++) {
      const t = 0.24 + (0.62 * (q + 0.5)) / 180;
      // To stay, that is: at their own door they stop a moment, on the way in and out.
      const still = l.of.plans.filter((d) => d.stays.some((x) => t >= x.t0 && t < x.t1 && secs(x.t1 - x.t0) > 5)).map((d) => ({ d, w: at(l, d, t) })).filter(({ w }) => w.visible && w.boat === null && w.activity !== "walk" && w.activity !== "play");
      stood += still.length;
      for (const [i, a] of still.entries()) {
        if (doors.some((p) => Math.hypot(p.x - a.w.x, p.y - a.w.y) < 0.35)) inDoor++;
        for (const b of still.slice(i + 1)) if (Math.hypot(a.w.x - b.w.x, a.w.y - b.w.y) < 0.35) onto++;
      }
    }
  }
  assert.ok(stood > 10_000, `${stood} looks`);
  assert.ok(inDoor / stood < 0.01, `${inDoor} of ${stood} in a doorway`);
  assert.ok(onto / stood < 0.01, `${onto} of ${stood} inside somebody else`);
});

test("C141: the same for everybody who looks: from its own copy of the village, whatever was asked before", () => {
  for (const l of lived.filter((_, i) => i % 7 === 0)) {
    const s = structuredClone(l.s), plan = structuredClone(l.plan);
    dayPlans(s, plan, l.day + 1);
    assert.deepEqual(dayPlans(s, plan, l.day), l.of);
  }
});

test("C141: a stranger who changes one day changes that one, and the house's, and nobody else's", () => {
  let tried = 0;
  for (const l of lived) {
    const crew = l.of.plans.find((d) => d.boat !== null && l.age.get(d.person)! >= 16);
    if (!crew) continue;
    const house = (id: string) => l.s.people.find((p) => p.id === id)!.household;
    const kept = dayPlans(l.s, l.plan, l.day, [{ kind: "ashore", person: crew.person, day: l.day, by: "stranger" } as unknown as LifeChange]).plans;
    assert.equal(kept.length, l.of.plans.length);
    for (const [i, d] of kept.entries()) if (house(d.person) !== house(crew.person)) assert.deepEqual(d, l.of.plans[i], `${d.person} has another day because ${crew.person} stayed ashore`);
    assert.notDeepEqual(kept.find((d) => d.person === crew.person), crew);
    tried++;
  }
  assert.ok(tried > 5, `${tried} crews`);
});
