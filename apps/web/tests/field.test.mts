import test from "node:test";
import assert from "node:assert/strict";
import { atReveal, blankFeedback, newReportId, report, selectObstacle, type Obstacle } from "../src/lib/first/field";
import { choose, newVoyage, pairedScore } from "../src/lib/first/voyage";

test("a single independent run id, elapsed whole seconds, and no invalid intervals", () => {
  const id = newReportId();
  assert.match(id, /^[0-9a-f]{24}$/);
  assert.notEqual(id, newReportId());
  assert.equal(atReveal(10, 1011)?.seconds, 2);
  assert.equal(atReveal(8000, 2000), null);
  assert.equal(atReveal(0, 86400001), null);
  assert.equal(atReveal(0, NaN), null);
  assert.equal(atReveal(0, 1)?.seconds, 1);
});

test("an unfinished attempt cannot report success or score; skip and none differ", () => {
  const id = newReportId();
  const flags = { self: true, meet: true, friend: false };
  const r = report(id, null, flags, blankFeedback(), true);
  assert.deepEqual(r, {
    schema: "echo.playtest.1",
    id,
    completed: false,
    seconds: null,
    self: true,
    meet: false,
    friend: false,
    assisted: null,
    comprehension: null,
    clarity: null,
    friction: [],
  });
  assert.deepEqual(selectObstacle(["trust"], "none"), ["none"]);
  assert.deepEqual(selectObstacle(["none"], "invite"), ["invite"]);
  assert.deepEqual(selectObstacle(["invite"], "invite"), []);
});

test("only an opt-in rounded paired gain and fixed response categories can be exported", async () => {
  let v = newVoyage();
  for (const choice of [0, 1, 0, 1] as const) v = await choose(v, choice);
  const raw = pairedScore({ ...v, opened: true });
  assert.ok(raw);
  const elapsed = atReveal(0, 12001, raw);
  const reach = { self: true, friend: false, meet: true, name: "should not be in the file" };
  const f = { ...blankFeedback(), friction: ["trust", "trust", "unknown", "pace"] as Obstacle[], choices: [0, 1, 0, 1] };
  const id = newReportId();
  const plain = report(id, elapsed, reach, f, false);
  const opt = report(id, elapsed, reach, f, true);
  assert.equal(plain.score, undefined);
  assert.deepEqual(plain.friction, ["pace", "trust"]);
  assert.deepEqual(Object.keys(opt.score!).sort(), ["gain", "model", "n"]);
  assert.equal(Number.isInteger(opt.score!.gain * 20), true);
  assert.ok(Math.abs(opt.score!.gain - raw.gain) <= 0.02500001);
  assert.ok(!JSON.stringify(opt).includes(v.id));
  assert.doesNotMatch(JSON.stringify(opt), /name|choices|baseline|timestamp|own|unknown/);
  assert.deepEqual(atReveal(0, 1, { model: 2, n: 3, gain: 1.1 }), { seconds: 1 });
  assert.deepEqual(atReveal(0, 1, { model: 1, n: 3, gain: 0 }), { seconds: 1 });
});
