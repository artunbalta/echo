import test from "node:test";
import assert from "node:assert/strict";
import type { VillagePlan } from "@echo/planet";
import {
  areaAt,
  arrive,
  clearContext,
  counts,
  emptyAreas,
  responseBand,
  Walk,
} from "../src/lib/knowable/villageContext";
import { contextScore, contextWeight } from "../src/lib/knowable/villageNet";
import { forecastNote, decideVisit, nextNote, type Visit } from "../src/lib/knowable/visit";
import { actionForecast, packMemory, readMemory, remember, toHabit } from "../src/lib/knowable/habits";
import { story, storyLength, scenes } from "../src/lib/knowable/notes";
import { probes } from "../src/lib/knowable/challenge";
import { villageReading } from "../src/lib/live/readings";
import { readiness } from "../src/lib/knowable/readiness";

const empty = (): Visit => ({ initial: [], log: [], areas: emptyAreas() });
const ask = (s: Visit, who = "r1") => forecastNote(s, "quick", undefined, 0, who);
const talk = (s: Visit, resident: string, verb = "ask") =>
  remember(s, { ...toHabit(verb, "conversation"), resident });

test("the six areas follow the settlement plan, including a rotated field and dock", () => {
  const plan = {
    centre: { x: 0, y: 0 },
    greenRadiusM: 6,
    plots: [{ x: -20, y: 1, widthM: 5, depthM: 3 }],
    fields: [{ x: 34, y: 0, heading: Math.PI / 2, widthM: 5, lengthM: 18 }],
    mine: { x: 100, y: 0 },
    dock: { root: { x: 0, y: -20 }, heading: -Math.PI / 2, lengthM: 20 },
  } as unknown as VillagePlan;
  for (const [x, y, area] of [
    [0, 0, "green"],
    [-22, 1, "homes"],
    [0, -38, "pier"],
    [34, 9, "fields"],
    [108, 0, "mine"],
    [41, 0, "trail"],
  ] as const)
    assert.equal(areaAt(plan, { x, y }), area);
});
test("spawn, idle, teleport and repeated samples never count as extra trips", () => {
  const w = new Walk();
  const observe = (x: number, moving = false) => w.sample({ x, y: 0 }, "green", moving);
  for (let j = 0; j < 50; j++) assert.equal(observe(10), undefined);
  assert.equal(observe(50, true), undefined);
  for (let i = 0; i < 4; i++) assert.equal(observe(51 + i, true), undefined);
  assert.equal(observe(55, true), "green");
  for (let j = 56; j < 90; j++) assert.equal(observe(j, true), undefined);
  let s = empty();
  for (let j = 0; j < 600; j++) s = arrive(s, "homes");
  assert.ok(s.areas!.homes <= 255);
  assert.deepEqual(readiness(s, "quick"), readiness(empty(), "quick"));
  assert.deepEqual(counts(s), { visits: s.areas!.homes, residents: 0, timed: 0 });
});
test("each source changes the next forecast, never the answer which supplied it", () => {
  const s = empty();
  assert.deepEqual(ask(s), ask({ log: [], initial: [] }));
  assert.notEqual(ask(arrive(s, "homes")).p, ask(arrive(s, "pier")).p);
  assert.notEqual(ask(talk(s, "r1")).p, ask(talk(s, "r2")).p);
  const f = ask(s);
  const one = decideVisit(s, "r1", 0, f, 1, undefined, 0);
  const two = decideVisit(s, "r1", 0, f, 1, undefined, 2);
  assert.deepEqual(one.log[0].forecast, two.log[0].forecast);
  assert.notEqual(ask(one, "r2").p, ask(two, "r2").p);
  assert.notEqual(ask(one, "r1").p, ask(one, "r2").p);
  assert.equal(ask(one, "r2").p, ask(one, "r3").p);
  assert.deepEqual([0, 299, 300, 2999, 3000, 9000, 45001, NaN].map(responseBand), [
    undefined,
    undefined,
    0,
    0,
    1,
    2,
    undefined,
    undefined,
  ]);
  const menu = [{ id: "ask" }, { id: "ask-work" }];
  const m = talk(talk(s, "r1"), "r2", "ask-work");
  assert.equal(actionForecast(m, "conversation", menu, "r1").winner?.id, "ask");
  assert.equal(actionForecast(m, "conversation", menu, "r2").winner?.id, "ask-work");
});
test("ignoring a reply removes its duration and trust update, and delegated choices supply neither", () => {
  const s = arrive(empty(), "green");
  const f = ask(s);
  const d = decideVisit(s, "r1", 0, f, "echo", undefined, 2);
  assert.equal(d.log.length, 1);
  assert.equal(d.log[0].band, undefined);
  assert.equal(contextScore(d), undefined);
  assert.equal(ask(d).p, f.p);
  const denied = decideVisit(s, "r1", 0, f, f.call === 0 ? 1 : 0, undefined, 1);
  assert.ok(contextWeight(denied).indirect < contextWeight(s).indirect);
  assert.ok(contextScore(denied)!.before < contextScore(denied)!.after);
  denied.log[0].ignored = true;
  assert.equal(ask(denied).p, f.p);
  assert.equal(contextScore(denied), undefined);
  assert.deepEqual(contextWeight(denied), contextWeight(s));
});
test("private context survives a reload and stays out of aggregate reports and frozen tests", () => {
  let s = talk(arrive(empty(), "pier"), "private-resident");
  for (let i = 0; i < 21; i++) {
    const k = nextNote(s);
    const q = story(k, false, false, scenes(false, false));
    const f = forecastNote(s, q.cost, q.topic, k, "private-resident");
    s = decideVisit(s, "private-resident", i, f, i % 3 === 0 ? 1 : 0, q.topic, 1);
  }
  const restored = readMemory(packMemory(s))!;
  assert.equal(ask(restored).p, ask(s).p);
  assert.deepEqual(counts(restored), { visits: 1, residents: 1, timed: 21 });
  assert.deepEqual(contextScore(restored), contextScore(s));
  const raw = JSON.stringify(villageReading(s, 1));
  assert.doesNotMatch(raw, /private-resident|speaker|areas|pier|band|candidate|familiar/);
  const cleaned = clearContext(restored);
  assert.doesNotMatch(packMemory(cleaned), /"areas"|"band"|"resident"|"local"/);
  assert.ok(readMemory(packMemory(cleaned)));
  assert.deepEqual(villageReading(s, 1), villageReading(cleaned, 1));
  for (const [j, [cost, topic]] of probes.entries())
    assert.deepEqual(
      forecastNote(restored, cost, topic, storyLength + j),
      forecastNote(cleaned, cost, topic, storyLength + j),
    );
});
test("a legacy consent does not start timing or storing new cues, corrupt extensions fail closed", () => {
  const prior = readMemory(packMemory({ initial: [], log: [] }))!;
  assert.equal(prior.areas, undefined);
  assert.equal(arrive(prior, "pier"), prior);
  assert.equal(decideVisit(prior, "v", 0, ask(prior), 0, undefined, 1).log[0].band, undefined);
  const s = talk(arrive(empty(), "green"), "r1");
  const saved = packMemory(decideVisit(s, "r1", 0, ask(s), 0, undefined, 1));
  for (const tamper of [
    (x: any) => (x.areas.green = 256),
    (x: any) => (x.actions[0].resident = "chat text"),
    (x: any) => (x.log[0].forecast.trial.local.candidate = 0),
    (x: any) => (x.log[0].band = 3001),
  ]) {
    const x = JSON.parse(saved);
    tamper(x);
    assert.equal(readMemory(JSON.stringify(x)), null);
  }
});
