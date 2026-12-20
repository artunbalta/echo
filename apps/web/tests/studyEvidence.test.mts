import test from "node:test";
import assert from "node:assert/strict";
import { answerStudy, startStudy, type StudySession } from "../src/lib/first/blindStudy";
import { studyReading } from "../src/lib/live/readings";
import {
  average,
  parseReading,
  validAdvance,
  studyVersion,
  type Fit,
  type Reading,
  type RecordRow,
} from "../src/lib/live/protocol";
import { matching, paired, reference, inference, segment, interpretation } from "../src/lib/live/inference";
import { cutoff, planSize } from "../src/lib/live/critical";
import { probes } from "../src/lib/knowable/challenge";
import { forecastNote } from "../src/lib/knowable/visit";
import { storyLength } from "../src/lib/knowable/notes";
const close = (a: number, b: number, d = 1e-8) => assert.ok(Math.abs(a - b) < d, a + " vs " + b);
function advance(s: StudySession, end: number, mask = 0) {
  while (s.count < end) s = answerStudy(s, s.count, ((mask >> s.count) & 1) as 0 | 1);
  return s;
}
const read = (n: number, mask = 0) =>
  studyReading(advance(startStudy(), n, mask), n, { entry: "before", match: true });
const row = (data: Reading): RecordRow => ({
  data,
  firstCount: 0,
  id: "fake",
  start: new Date(1).toISOString(),
  updated: new Date(5).toISOString(),
  v: 1,
});
test("comparison consent is explicit, rates are strictly paired by cost and only arrive after all replies", () => {
  const base = advance(startStudy(), 18, 18298);
  const opt = studyReading(advance(base, 24), 42);
  assert.equal(opt.study!.match, false);
  assert.equal(opt.study!.fit, undefined);
  assert.equal(read(23).study!.fit, undefined);
  for (let bits = 0; bits < 64; bits++) {
    const full = advance(base, 24, bits << 18);
    const v = studyReading(full, 50, { entry: "before", match: true });
    assert.ok(parseReading(JSON.parse(JSON.stringify(v))));
    const y = full.visit.challenge!.answers.map((x) => 1 - x);
    assert.deepEqual(
      v.study!.fit!.rate,
      [
        [2, 3],
        [0, 4],
        [1, 5],
      ].map(([i, j]) => (y[i] + y[j]) / 2),
    );
    assert.equal(parseReading({ ...v, study: { ...v.study, match: false } }), null);
    assert.equal(parseReading({ ...v, study: { ...v.study, entry: "end" } }), null);
    assert.equal(parseReading({ ...v, study: { ...v.study, identity: "name" } }), null);
    assert.equal(parseReading({ ...v, probe: { ...v.probe, middle: [0] } }), null);
    assert.equal(parseReading({ ...v, study: { ...v.study, fit: { ...v.study!.fit, rate: [0.2, 1, 0] } } }), null);
  }
});
test("the 12 checkpoint and the suffix control are causal across all 64 possible holdouts", () => {
  const at12 = advance(startStudy(), 12, 1234);
  const mid = probes.map(([cost, topic], i) => forecastNote(at12.visit, cost, topic, storyLength + i).p);
  const at18 = advance(at12, 18, 123456);
  assert.deepEqual(at18.middle, mid);
  const alternative = advance(startStudy(), 18, (123456 & ~4095) | 2027);
  assert.deepEqual(at18.tail, alternative.tail);
  assert.notDeepEqual(at18.noNetworks, alternative.noNetworks);
  for (let y = 0; y < 64; y++) {
    const s = advance(at18, 24, y << 18);
    for (const k of ["middle", "tail", "noNetworks", "noTrace"] as const) assert.equal(s[k], at18[k]);
    assert.equal(s.visit.log.length, 18);
    assert.deepEqual(s.visit.challenge!.late, at18.visit.challenge!.late);
  }
});
test("server changes cannot patch prior scores, change sharing mode or change groups", () => {
  const a = read(20),
    b = read(24);
  assert.ok(validAdvance(a, b));
  assert.ok(!validAdvance(a, read(24, 1 << 19)));
  assert.ok(!validAdvance(a, { ...b, study: { ...b.study!, batch: "abcdef0123456789" } }));
  assert.ok(!validAdvance(a, { ...b, study: { ...b.study!, match: false } }));
  assert.ok(!validAdvance({ ...a, phase: "stopped" }, b));
  assert.ok(!validAdvance(b, { ...b, study: { ...b.study!, fit: { ...b.study!.fit!, rate: [0, 0, 0] } } }));
});
test("paired limits and risk planning match independent Student t and noncentral t calculations", () => {
  close(cutoff(30), 2.66319572259263);
  close(cutoff(501), 2.497705474412374, 0.01);
  assert.ok(cutoff(502) < cutoff(501));
  assert.equal(planSize(0.03), 132);
  assert.equal(planSize(0), null);
  const pair = paired([0.03, 0.01, -0.01, 0.01, 0.01]);
  close(pair.gain!, 0.01);
  close(pair.sd!, Math.sqrt(0.0002));
  assert.ok(pair.lo! < 0 && pair.hi! > 0);
  assert.equal(paired([0.03, 0.03]).lo, null);
  assert.equal(paired([]).gain, null);
  assert.equal(interpretation(paired(Array(80).fill(0.2))), "Insufficient precision");
});
test("all-pair linear formula and jackknife equal direct quadratic swaps and deletion", () => {
  const data: Fit[] = Array.from({ length: 13 }, (_, i) => ({
    rate: [(i % 3) / 2, ((i + 1) % 3) / 2, i % 2],
    forecast: [(i + 2) / 16, ((i * i) % 11) / 12, i % 2 === 0 ? 0.2 : 0.8],
  }));
  for (const pattern of [false, true]) {
    const brute = (rows: Fit[]) => {
      const center = (a: number[]) => a.map((x) => x - (pattern ? average(a) : 0));
      return average(
        rows.map((i, k) =>
          average(
            rows
              .filter((_, j) => j !== k)
              .map((j) =>
                average(
                  center(i.rate).map(
                    (y, h) => (center(j.forecast)[h] - y) ** 2 - (center(i.forecast)[h] - y) ** 2,
                  ),
                ),
              ),
          ),
        ),
      );
    };
    const full = matching(data, pattern),
      leave = data.map((_, i) => brute(data.filter((_, j) => j !== i)));
    close(full.gain!, brute(data));
    close(full.se!, Math.sqrt((leave.length - 1) * average(leave.map((x) => (x - average(leave)) ** 2))));
  }
  const overall = data.map((_, i) => ({ forecast: [i / 14, i / 14, i / 14], rate: [i / 14, i / 14, i / 14] }));
  assert.ok(matching(overall).gain! > 0);
  close(matching(overall, true).gain!, 0);
  assert.equal(matching([]).gain, null);
  assert.equal(reference([data[0]]), null);
});
test("late exports, unknown versions, incomplete and out-of-window runs cannot count as successes", () => {
  const v = read(24),
    r = row(v),
    early = row(read(10)),
    late = { ...r, firstCount: 3 };
  const imported = { ...r, data: { ...v, study: undefined } };
  assert.equal(segment(imported), "archive");
  assert.equal(segment(late), "late");
  const plan = { version: studyVersion, opens: 0, closes: 4, id: "f".repeat(16) };
  const batched = row({ ...v, study: { ...v.study!, batch: plan.id } });
  assert.equal(segment(batched, plan), "window");
  assert.equal(segment(batched), "other");
  const z = inference([r, early, late, imported]);
  assert.equal(z.starts, 2);
  assert.equal(z.finished, 1);
  assert.equal(z.matchingCount, 1);
  close(z.bounds![1] - z.bounds![0], 1);
  assert.equal(inference([batched], plan.closes).finished, 0);
  assert.equal(inference([r], 5).finished, 0);
  assert.equal(inference([]).checkpoints[0], null);
});
