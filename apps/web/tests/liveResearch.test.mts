import test from "node:test";
import assert from "node:assert/strict";
import { answerStudy, startStudy, studyScores } from "../src/lib/first/blindStudy";
import { choose, newVoyage, RETURN_DELAY } from "../src/lib/first/voyage";
import { appointment, opensAt, returnStory } from "../src/lib/first/return";
import { ferryReading, studyReading, villageReading } from "../src/lib/live/readings";
import { average, blank, parseReading, round, type Reading, type RecordRow } from "../src/lib/live/protocol";
import { curve, score } from "../src/lib/live/summary";

const row = (data: Reading): RecordRow => ({ data, id: "test", start: "", updated: "", v: 1 });
test("all study prefixes preserve the frozen study scoring and exclude direct choices", () => {
  let s = startStudy();
  for (let n = 0; n <= 24; n++) {
    const d = studyReading(s, n);
    assert.deepEqual(parseReading(JSON.parse(JSON.stringify(d))), d);
    assert.ok(parseReading(villageReading(s.visit, n)));
    assert.ok(!JSON.stringify(d).includes(s.id));
    assert.equal(d.log.echo?.length ?? 0, Math.min(18, n));
    assert.equal(d.probe?.echo?.length ?? 0, Math.max(0, n - 18));
    assert.equal(score([row(d)], true).n, n === 24 ? 1 : 0);
    if (n === 24) {
      const expected = studyScores(s)!.losses;
      for (const [key, reference] of Object.entries({
        echo: expected.echo,
        base: expected.frequency,
        early: expected.early,
        neural: expected.network,
        without: expected.noTrace,
        context: expected.context,
      })) {
        assert.ok(Math.abs(average(d.probe![key as keyof typeof d.log]!) - reference) < 0.000001, key);
      }
    } else s = answerStudy(s, n, n % 3 ? 1 : 0);
  }
});
test("only the forecasts made before a choice count, including the return", async () => {
  for (let seq = 0; seq < 16; seq++) {
    let v = newVoyage();
    v.self = [0, 1, 0];
    for (let i = 0; i < 4; i++) {
      v = await choose(v, seq & (1 << i) ? 1 : 0);
      assert.ok(parseReading(ferryReading(v, "ferry", i)));
    }
    v.opened = true;
    const first = ferryReading(v, "ticket", 4);
    const pair = ferryReading(v, "pair", 5, [0, 1, 1]);
    assert.ok(parseReading(pair));
    assert.equal(first.log.echo!.length, 3);
    assert.equal(opensAt(v), v.tomorrow!.at + RETURN_DELAY);
    const event = appointment(v, false)!;
    assert.match(event, /BEGIN:VALARM/);
    assert.ok(!event.includes(v.id) && !event.includes(v.tomorrow!.hash));
    const back = { ...v, revisit: 0 as const };
    const d = ferryReading(back, "ticket", 86400);
    assert.ok(parseReading(d));
    assert.deepEqual(d.log.echo!.slice(0, 3), first.log.echo);
    assert.equal(d.log.echo![3], round(-Math.log(v.tomorrow!.p / 10000)));
    assert.notEqual(returnStory(back, false), returnStory({ ...back, revisit: 1 }, false));
  }
});
test("curves show changing denominators and runs receive equal weight", () => {
  const sample = (x: number[]) =>
    row({ ...blank("ferry"), count: 1 + x.length, log: { echo: x, base: x.map(() => 1) } });
  const runs = [sample([0, 1, 2]), sample([0])];
  assert.deepEqual(
    curve(runs, false, true).points.map((p) => [p.n, p.vals[0]]),
    [
      [2, 0],
      [1, 0.5],
      [1, 1],
    ],
  );
  assert.equal(curve(runs, false, false).points[2].vals[0], 2);
  assert.equal(score(runs, false).pairs[0].gain, 0.5);
  assert.equal(score([], false).pairs.length, 0);
});
test("a report cannot include text, identifiers, unbounded traces, invalid scores or mixed protocols", () => {
  const x = { ...blank("ferry"), count: 2, log: { echo: [0.4], base: [0.8] } };
  assert.ok(parseReading(x));
  for (const change of [
    { details: "test" },
    { id: "x" },
    { friction: ["x"] },
    { phase: "finished" },
    { count: 100 },
    { probe: {} },
    { handoff: 5 },
    { log: { echo: [0.1] } },
    { log: { echo: [NaN], base: [0.8] } },
    { log: { echo: [-0.1], base: [0.8] } },
    { log: { ...x.log, chat: [] } },
  ])
    assert.equal(parseReading({ ...x, ...change }), null);
});
