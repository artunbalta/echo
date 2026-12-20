/**
 * Does `sure` mean anything? (docs/MATH.md, 7.) One day is learned from; then the point is frozen, and every moment of the next
 * day is put in one of ten rows by how sure the point said it was there. If the number is worth showing, a surer moment is
 * one at which the point beats people in general by more.
 *
 *   node --import tsx scripts/math/sure.ts [--records <folder> --weights <file>]
 */
import { ASKED, type Point } from "../../src/index";
import { PEOPLE, day, keep, liveWith, mean, round, share } from "./common";

const ROWS = 10;
const found = await share(import.meta.url, () => PEOPLE.map((seed) => ({ seed })), ({ seed }) => {
  const live = liveWith(), p = live.point as Point;
  for (const r of day(seed, 0)) live.step(r);
  // what the panel says at the end of the day, and what is left of it when the night has let the day go
  p.settle();
  const day1 = p.ways;
  p.leave(), p.settle();
  const inner = { ways: p.ways, day: day1, held: p.n };
  p.push = () => ({ at: 0, fresh: false }); // frozen: what is judged is what was sure
  const rows = Array.from({ length: ROWS }, () => ASKED.map(() => [0, 0, 0])), said: number[] = [];
  let now = 0;
  const waits: number[] = [];
  (live as { on: unknown }).on = (q: (typeof ASKED)[number], all: Float64Array) => {
    // body and eye are answered ten ticks on, an act one; the sureness belongs to the moment the guess was made
    const back = q === "body" || q === "eye" ? 10 : q === "act" ? 1 : -1;
    if (back < 0) return;
    const s = waits[waits.length - 1 - back] ?? now, a = rows[Math.min(ROWS - 1, Math.floor(s * ROWS))][ASKED.indexOf(q)];
    a[0]++, (a[1] += all[0]), (a[2] += all[1]);
  };
  for (const r of day(seed, 1)) {
    live.step(r);
    waits.push((now = p.sure(live.now.sight.zn))), said.push(now);
  }
  return { rows, inner, mean: mean(said) };
});
const rows = Array.from({ length: ROWS }, (_, i) => ({ from: i / ROWS, to: (i + 1) / ROWS, ...Object.fromEntries(ASKED.slice(0, 3).map((q, k) => { const t = [0, 0, 0]; for (const f of found) f.rows[i][k].forEach((v, j) => (t[j] += v)); return [q, { moments: t[0], gain: round((t[2] - t[1]) / Math.max(1, t[0])) }]; })) })) as (Record<string, { moments: number; gain: number }> & { from: number; to: number })[];
console.log(`held ${mean(found.map((f) => f.inner.held)).toFixed(0)}, evidence in ${mean(found.map((f) => f.inner.day)).toFixed(1)} directions at the end of the day (${Math.min(...found.map((f) => f.inner.day)).toFixed(0)} to ${Math.max(...found.map((f) => f.inner.day)).toFixed(0)}), ${mean(found.map((f) => f.inner.ways)).toFixed(1)} after the night, sure ${mean(found.map((f) => f.mean)).toFixed(2)} on average`);
for (const r of rows) console.log(`sure ${r.from.toFixed(1)}..${r.to.toFixed(1)}`, ...ASKED.slice(0, 3).map((q) => `  ${q} ${String(r[q].moments).padStart(6)} moments ${r[q].gain >= 0 ? "+" : ""}${r[q].gain.toFixed(4)}`));
keep("sure", { held: round(mean(found.map((f) => f.inner.held)), 0), ways: round(mean(found.map((f) => f.inner.ways)), 1), day: { ways: round(mean(found.map((f) => f.inner.day)), 1), least: round(Math.min(...found.map((f) => f.inner.day)), 1), most: round(Math.max(...found.map((f) => f.inner.day)), 1) }, rows });
