import test from "node:test";
import assert from "node:assert/strict";
import { calibration, predict, type Forecasts } from "../src/lib/knowable/adaptive";
import { callFor, ON } from "../src/lib/knowable/calls";
import { emptyBook, learnFrom, openAll, sealMoment, settle } from "../src/lib/knowable/envelopes";
import { brokenAt } from "../src/lib/knowable/seal";
import { firstLetter, REACH, BEAT, playNote, traceLights, distance } from "../src/game/world/lanternWalk";
import { wallBoomLimit } from "../src/game/world/cameraObstacles";

test("the well requires three separate replies in range and both destinations work", () => {
  const places = { well: { x: 15, y: 0 }, gate: { x: 0, y: 0 }, water: { x: 31, y: 4 }, coastal: true };
  let walk = playNote(firstLetter(), places.gate, places, 0);
  assert.equal(walk.chapter, "follow");
  assert.equal(walk, playNote(walk, places.gate, places, 1));
  walk = playNote(walk, places.well, places, 2);
  assert.equal(walk.chapter, "answer");
  for (let i = 0; i < 3; i++) {
    const t = walk.started + BEAT * 0.62;
    walk = playNote(walk, places.well, places, walk.started + 0.1);
    assert.equal(walk.notes, i);
    assert.equal(walk.missed, true);
    assert.equal(playNote(walk, places.gate, places, t), walk);
    walk = playNote(walk, places.well, places, t);
  }
  assert.equal(walk.chapter, "carry");
  assert.equal(playNote(walk, places.well, places, 11), walk);
  for (const target of ["water", "gate"] as const) {
    const final = playNote(walk, places[target], places, 12);
    assert.equal(final.chapter, target);
    assert.equal(playNote(final, places.well, places, 22), final);
  }
});
test("trail avoids blocked edges and stops within reach of a solid well", () => {
  const start = { x: 1, y: 0 },
    to = { x: 15, y: 0 };
  const free = (x: number, y: number) => (x < 4 || x > 9 || Math.abs(y) > 4) && distance({ x, y }, to) > 1.5;
  const path = traceLights(start, to, free);
  assert.ok(path.length > 13 && distance(path.at(-1)!, to) < REACH);
  for (const [i, p] of path.entries()) {
    assert.ok(free(p.x, p.y));
    if (i) {
      assert.ok(free(p.x, path[i - 1].y) && free(path[i - 1].x, p.y));
    }
  }
  assert.deepEqual(
    traceLights(start, to, () => false),
    [],
  );
});
test("camera sweep intersects rotated walls and leaves cutaways open", () => {
  const wall = { x: 3, y: 1, halfAlong: 0.8, halfAcross: 2, heading: Math.PI / 3 };
  const hit = wallBoomLimit([0, 2, 0], [1, 0, 0], 5, [wall]);
  assert.ok(hit > 0 && hit < 4);
  assert.equal(wallBoomLimit([3, 2, -1], [1, 0, 0], 5, [wall]), 5);
  assert.equal(wallBoomLimit([0, 2, 0], [-1, 0, 0], 5, [wall]), 5);
});
test("an incomplete or mismatched encounter cannot change a later forecast", async () => {
  let book = emptyBook();
  for (const ref of ["a", "b"]) book = await sealMoment(book, { kind: "woodpile", arm: null, ref }, ref);
  assert.equal(book.chain[0].p, book.chain[1].p);
  assert.equal(settle(book, { kind: "litter", ref: "a", outcome: "tidy" }), book);
  const hash = book.chain[1].hash;
  book = settle(book, { ref: "a", kind: "woodpile", outcome: "stack" });
  book = await sealMoment(book, { kind: "woodpile", arm: null, ref: "c" }, "c");
  assert.equal(book.chain[1].hash, hash);
  assert.equal(book.chain[1].looks.same, 0);
  assert.equal(book.chain[2].looks.same, 1);
  assert.equal(await brokenAt(book.chain), null);
});
test("a change in behaviour and opposing contexts are learnable in sequence", () => {
  const kind = "fallen-elder" as const;
  type Row = { kind: typeof kind; arm: string; did: string; forecasts: Forecasts };
  const history: Row[] = [];
  const forecast = (arm: string) => predict(history, kind, arm, () => null);
  const see = (arm: string, did: string) => {
    const { call, forecasts } = forecast(arm);
    assert.ok(Math.abs(Object.values(call.dist).reduce((a, b) => a + b, 0) - 1) < 1e-8);
    history.push({ kind, arm, did, forecasts });
  };
  assert.deepEqual(forecast("alone").call, callFor([], kind));
  for (let i = 0; i < 18; i++) {
    see("alone", "help-up");
    see("onlookers", ON);
  }
  assert.equal(forecast("alone").call.outcome, "help-up");
  assert.equal(forecast("onlookers").call.outcome, ON);
  history.length = 0;
  for (let i = 0; i < 32; i++) see("alone", "help-up");
  for (let i = 0; i < 13; i++) see("alone", ON);
  assert.equal(forecast("alone").call.outcome, ON);
  assert.equal(
    callFor(
      history.map((r) => ({ kind, outcome: r.did })),
      kind,
    ).outcome,
    "help-up",
  );
});
test("calibration ignores closed envelopes, pairs only available baselines", () => {
  const row = { p: 0.8, call: "help", did: "help", open: true };
  const report = calibration([
    row,
    { ...row, did: ON, crowd: ON },
    { ...row, open: false },
    { ...row, did: null },
  ])!;
  assert.equal(report.n, 2);
  assert.equal(report.pairs, 1);
  assert.equal(report.hits, 1);
  assert.equal(report.pairedHits, 0);
  assert.equal(report.crowdHits, 1);
  assert.ok(Math.abs(report.brier - 0.34) < 1e-8);
});

test("a glimpse and a correction change only subsequent learning, never the audit", async () => {
  const meet = { kind: "woodpile", arm: null, ref: "a" } as const;
  let b = await sealMoment(emptyBook(), meet, "0");
  b = settle(b, { ...meet, seenS: 1.2, nearestM: 8, outcome: "left" });
  assert.equal(b.chain[0].ignored, true);
  assert.equal(learnFrom(b, "a", true).chain[0].ignored, true);
  b = openAll(b);
  const score = calibration(b.chain);
  const skip = await sealMoment(b, { ...meet, ref: "b" }, "1");
  assert.equal(skip.chain[1].looks.same, 0);
  const include = await sealMoment(learnFrom(b, "a", true), { ...meet, ref: "b" }, "1");
  assert.equal(include.chain[1].looks.same, 1);
  const undo = learnFrom(include, "a", false);
  assert.equal(await brokenAt(undo.chain), null);
  assert.deepEqual(calibration(undo.chain), score);
  assert.equal(undo.chain[1].hash, include.chain[1].hash);
  const active = settle(undo, { ...meet, ref: "b", seenS: 0.2, nearestM: 9, outcome: "stack" });
  assert.equal(active.chain[1].ignored, undefined);
});
