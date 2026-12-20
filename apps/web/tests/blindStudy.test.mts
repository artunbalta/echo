import assert from "node:assert/strict";
import test from "node:test";
import { answerStudy, startStudy, studyReport, studyScores } from "../src/lib/first/blindStudy";
import {
  comparisons,
  emptyBatch,
  mergeReports,
  parseStudyReport,
  protocol,
  review,
} from "../src/lib/first/studyReports";
import { probes } from "../src/lib/knowable/challenge";
import { forecastNote } from "../src/lib/knowable/visit";
import { storyLength } from "../src/lib/knowable/notes";

function run(s = startStudy(), limit = 24, pick?: (i: number) => 0 | 1) {
  while (s.count < limit) s = answerStudy(s, s.count, pick ? pick(s.count) : s.count % 3 ? 1 : 0);
  return s;
}
const id = (n: number) => n.toString(16).padStart(24, "0");
test("the protocol fixes 3 balanced training blocks and counterbalances every cost in every block", () => {
  let s = startStudy();
  assert.equal(studyScores(s), null);
  assert.equal(answerStudy(s, 1, 1), s);
  for (let k = 0; k < 4; k++) {
    const cells = [];
    for (let j = 0; j < 6; j++) {
      const cost = s.current!.forecast?.cost ?? probes[j][0];
      cells.push(cost + "/" + s.first[s.count]);
      const n = s.count;
      s = answerStudy(s, n, j % 2 ? 1 : 0);
      assert.equal(answerStudy(s, n, 1), s);
      if (s.count < 6) assert.equal(s.visit.challenge, undefined);
      if (s.count < 18) assert.equal(s.visit.challenge?.late, undefined);
      if (s.count < 24) assert.equal(studyScores(s), null);
    }
    assert.equal(new Set(cells).size, 6);
  }
  assert.equal(s.current, null);
  assert.equal(answerStudy(s, 24, 1), s);
  assert.deepEqual(
    s.visit.log.map((x) => x.forecast.slot),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 21],
  );
});

test("the actual Stage 7 learner supplies the two frozen checkpoints, held-out replies never train either model", () => {
  const prefix = run(startStudy(), 6);
  const early = structuredClone(prefix.visit.challenge!.early);
  const ready = run(prefix, 18);
  assert.deepEqual(ready.visit.challenge!.early, early);
  const late = structuredClone(ready.visit.challenge!.late!);
  for (const [i, [cost, topic]] of probes.entries()) {
    const f = forecastNote(ready.visit, cost, topic, storyLength + i).trial!;
    assert.equal(f.p[0], late.echo[i]);
    assert.equal(f.baseline[0], late.frequency[i]);
    assert.equal(f.neural[0], late.neural[i]);
    assert.equal(f.ablated[0], ready.noTrace![i]);
  }
  for (const choice of [0, 1] as const) {
    const s = run(ready, 24, () => choice);
    assert.equal(s.visit.log, ready.visit.log);
    assert.deepEqual(s.visit.challenge!.late, late);
    assert.deepEqual(s.visit.challenge!.early, early);
    assert.deepEqual(s.noTrace, ready.noTrace);
    const { gains, losses } = studyScores(s)!;
    const loss = (p: number[]) => p.reduce((sum, x) => sum + (choice === 0 ? 1 - x : x) ** 2, 0) / 6;
    assert.equal(losses.echo, loss(late.echo));
    assert.equal(gains.frequency, loss(late.frequency) - loss(late.echo));
    assert.equal(gains.trace, loss(ready.noTrace!) - loss(late.neural));
    assert.equal(gains.neutral, 0.25 - loss(late.echo));
  }
});

test("export is a whitelist, opt-in, coarse and limited to complete paired runs", () => {
  const half = run(startStudy(), 13);
  assert.deepEqual(studyReport(half, true), { schema: protocol, id: half.id, answered: 13 });
  const full = run(half, 24);
  assert.deepEqual(studyReport(full, false), { schema: protocol, id: half.id, answered: 24 });
  for (let n = 0; n < 64; n++) {
    const s = run(run(half, 18), 24, (i) => ((n >> (i - 18)) & 1) as 0 | 1);
    const record = studyReport(s, true);
    assert.deepEqual(Object.keys(record.gains!), [...comparisons]);
    assert.deepEqual(Object.keys(record), ["schema", "id", "answered", "gains"]);
    assert.deepEqual(parseStudyReport(JSON.parse(JSON.stringify(record))), record);
    for (const k of comparisons) assert.ok(Math.abs(record.gains![k] - studyScores(s)!.gains[k]) <= 0.0100000001);
  }
});

test("out-of-protocol reports, malformed numbers and additional fields never enter the cohort", () => {
  const ok = studyReport(run(), true);
  for (const x of [
    null,
    [],
    { ...ok, ip: "test" },
    { ...ok, answered: 23 },
    { ...ok, schema: "echo.playtest.1" },
    { ...ok, id: "name" },
    ...[NaN, 0.101, 0.011, 8, "0.24", null].map((v) => ({ ...ok, gains: { ...ok.gains, trace: v } })),
    { ...ok, gains: { ...ok.gains, neutral: 0.28 } },
    { ...ok, gains: { ...ok.gains, raw: [1, 1, 1] } },
  ]) {
    assert.equal(parseStudyReport(x), null);
  }
});

test("identical reports count once across batches, conflicts quarantine the whole run", () => {
  const ok = studyReport(run(), true);
  let b = mergeReports(emptyBatch(), [
    ok,
    { ...ok, gains: Object.fromEntries(Object.entries(ok.gains!).reverse()) },
    null,
  ]);
  assert.equal(b.duplicates, 1);
  assert.equal(b.invalid, 1);
  assert.equal(review(b, 2).attempts, null);
  const changed = { schema: protocol, id: ok.id, answered: 4 };
  b = mergeReports(b, [changed, ok, changed]);
  assert.equal(review(b, 2).conflicts, 1);
  assert.equal(review(b, 2).valid, 0);
  assert.equal(review(b, 2).scored, 0);
  assert.deepEqual(review(b, 2), review(mergeReports(emptyBatch(), [changed, changed, ok, null]), 2));
});

test("aggregate signs, denominators and missingness bounds use whole players and omit identifiers", () => {
  const record = studyReport(run(), true);
  const records = Array.from({ length: 5 }, (_, i) => ({
    ...record,
    id: id(i),
    gains: { ...record.gains, frequency: i === 0 ? -0.02 : 0.08 },
  }));
  const b = mergeReports(emptyBatch(), records.slice(0, 4));
  assert.equal(review(b, 4).comparisons.frequency, null);
  const unscored = { schema: protocol, id: id(10), answered: 24 };
  const exit = { schema: protocol, id: id(11), answered: 8 };
  const full = mergeReports(b, [records[4], unscored, exit]);
  const data = review(full, 8);
  assert.equal(data.valid, 7);
  assert.equal(data.noReport, 1);
  assert.equal(data.finished, 6);
  assert.equal(data.scored, 5);
  assert.equal(data.exits, 1);
  const primary = data.comparisons.frequency!;
  assert.ok(Math.abs(primary.mean - 0.06) < 1e-10);
  assert.equal(primary.positive, 4);
  assert.equal(primary.negative, 1);
  assert.deepEqual(primary.bounds, [(0.3 - 0.05 - 3) / 8, (0.3 + 0.05 + 3) / 8]);
  assert.equal(review(full, 6).comparisons.frequency!.bounds, null);
  assert.equal(review(full, null).comparisons.frequency!.bounds, null);
  assert.equal(JSON.stringify(data).includes(id(0)), false);
  assert.equal(parseStudyReport(data), null);
});
