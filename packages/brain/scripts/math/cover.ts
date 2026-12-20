/**
 * Is the 95 % bound of src/score.ts right 95 times in a hundred, and what happens to it when somebody looks all the time?
 * (docs/MATH.md, 9.) The same people play many sessions of ten minutes, each begun with an empty point. What a session of
 * that person gives on average is known from all of them together, so it can be counted how often one session's lower
 * bound lies below it. Then long evenings are put together from whole sessions with the true gain set to exactly zero,
 * and somebody looks at the bound after every stretch: how often does it ever say "better", when it is not?
 *
 *   node --import tsx scripts/math/cover.ts [--sessions 60] [--people 8]
 */
import assert from "node:assert/strict";
import { ASKED, HZ, RECENT, STRETCH_S, Score, always, rng, somebody } from "../../src/index";
import { PEOPLE, arg, keep, liveWith, mean, round, share } from "./common";

const SESSIONS = Number(arg("sessions", "60")), MIN = 10, F = 10, EVENINGS = 300, HOURS = 3;
/** Student's t, one-sided 95 %. */
const t95 = (df: number): number => (df > 200 ? 1.645 + 1.52 / df : [0, 6.314, 2.92, 2.353, 2.132, 2.015, 1.943, 1.895, 1.86, 1.833, 1.812][df] ?? 1.645 + 1.52 / df + 1.42 / df ** 2);
const runs = await share(import.meta.url, () => PEOPLE.flatMap((seed) => Array.from({ length: SESSIONS }, (_, d) => ({ seed, d }))), ({ seed, d }) => {
  const live = liveWith();
  for (const r of somebody(seed, MIN * 60 * HZ, d)) live.step(r);
  return live.score.stretches;
});

/** One bound over a run of stretches, as it stands after each of them: the sums of src/score.ts, kept up as they come. */
function* bounds(S: readonly Float64Array[], o: number, rival: number, by: number, least: number, width: (m: number) => number, less = 0): Generator<number> {
  let n = 0, d = 0, m = 0, nn = 0, nd = 0, dd = 0, a = 0, b = 0;
  for (let i = 0; i < S.length; i++) {
    (a += S[i][o]), (b += S[i][o + rival] - S[i][o + 1] - less * S[i][o]);
    if ((i + 1) % by === 0) { if (a) (n += a), (d += b), (nn += a * a), (nd += a * b), (dd += b * b), m++; a = b = 0; }
    const r = d / n;
    yield m < least ? NaN : r - width(m) * Math.sqrt((Math.max(0, dd - 2 * r * nd + r * r * nn) * m) / ((m - 1) * n * n));
  }
}
const last = (g: Iterable<number>): number => { let v = NaN; for (const x of g) v = x; return v; };
{
  // the formula here is the one there
  const s = new Score();
  s.stretches.push(...runs[0]);
  assert.ok(Math.abs(s.told("body").overAll!.general - last(bounds(runs[0], 0, 2, 1, RECENT, () => 1.645))) < 1e-9);
}
const ways = { "as `over` does it": [1, RECENT, () => 1.645], "whole minutes, Student's t": [6, 8, (m: number) => t95(m - 1)] } as const;
const asked = ASKED.slice(0, 4).flatMap((q, i) => [{ q, o: i * F }, { q: `${q}/which`, o: i * F + 5 }]);
const out: Record<string, Record<string, number>> = {};
for (const { q, o } of asked) {
  const held: Record<string, number[]> = {}, lag: number[] = [];
  for (const [i] of PEOPLE.entries()) {
    const mine = runs.slice(i * SESSIONS, (i + 1) * SESSIONS);
    let n = 0, d = 0;
    for (const S of mine) for (const s of S) (n += s[o]), (d += s[o + 2] - s[o + 1]);
    if (n < 50) continue;
    const truth = d / n;
    for (const [name, [by, least, width]] of Object.entries(ways)) for (const S of mine) { const v = last(bounds(S, o, 2, by, least, width)); if (!Number.isNaN(v)) (held[name] ??= []).push(v <= truth ? 1 : 0); }
    // how alike neighbouring stretches are, once the mean is taken out
    let c0 = 0, c1 = 0;
    for (const S of mine) { let was = NaN; for (const s of S) { const e = s[o + 2] - s[o + 1] - truth * s[o]; (c0 += e * e), (c1 += Number.isNaN(was) ? 0 : e * was), (was = e); } }
    lag.push(c1 / c0);
  }
  out[q] = { neighbours: round(mean(lag), 2), ...Object.fromEntries(Object.entries(held).map(([k, v]) => [k, round(mean(v), 3)])) };
}

// looking all the time, at somebody of whom nothing is known: the gain is set to zero by taking the person's own mean away
const r = rng(17), marks = [60, 180, 360, HOURS * 360].filter((m) => m <= HOURS * 360), looks = { "`over`, looked at all the time": [1, RECENT, () => 1.645], "`knows`, looked at all the time": [6, 10, always] } as const;
const ever: Record<string, Record<string, number[]>> = {};
for (const { q, o } of asked) {
  for (const [name, [by, least, width]] of Object.entries(looks)) {
    const said = marks.map(() => 0);
    let of = 0;
    for (const [i] of PEOPLE.entries()) {
      const mine = runs.slice(i * SESSIONS, (i + 1) * SESSIONS);
      let n = 0, d = 0;
      for (const S of mine) for (const s of S) (n += s[o]), (d += s[o + 2] - s[o + 1]);
      if (n < 50) continue;
      for (let e = 0; e < EVENINGS; e++) {
        const S: Float64Array[] = [];
        while (S.length < HOURS * 360) S.push(...mine[Math.floor(r() * SESSIONS)]);
        let k = 0, first = Infinity;
        for (const v of bounds(S.slice(0, HOURS * 360), o, 2, by, least, width, d / n)) { k++; if (v > 0) { first = k; break; } }
        marks.forEach((m, j) => (said[j] += first <= m ? 1 : 0)), of++;
      }
    }
    (ever[q] ??= {})[name] = said.map((v) => round(v / of, 3));
  }
}
console.log(`${PEOPLE.length} invented people, ${SESSIONS} sessions of ${MIN} minutes each; stretches of ${STRETCH_S} s`);
for (const [q, v] of Object.entries(out)) console.log(q.padEnd(12), `neighbouring stretches ${v.neighbours}`, ...Object.keys(ways).map((k) => ` ${k}: ${v[k]}`), " ever falsely \"better\" by", marks.map((m) => `${m / 6} min`).join(", ") + ":", ...Object.entries(ever[q]).map(([k, a]) => ` ${k} ${a.join(" ")}`));
keep("cover", { sessions: SESSIONS, minutes: MIN, marksMin: marks.map((m) => m / 6), truth: out, ever });
