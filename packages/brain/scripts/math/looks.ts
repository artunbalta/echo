/**
 * Ten ticks a second are not ten looks (docs/MATH.md, 7 and 14). A moment is answered a second later, so ten moments in a
 * row share nearly one answer; thirty goals in a row share one arrival. If the surprises e_t were new each time, their
 * sum would vary by the sum of their variances; it varies `inflated` times as much, 1 + 2 (rho_1 + rho_2 + ...), with rho
 * measured in the point's own space: <e_t, e_(t+lag)> k(z_t, z_(t+lag)). One over that is what a tick is worth.
 *
 *   node --import tsx scripts/math/looks.ts [--records <folder> --weights <file>]
 */
import { PART, Z, type Part, type Point } from "../../src/index";
import { PEOPLE, W, day, keep, liveWith, round, share } from "./common";

const LAG = { body: 200, act: 600, goal: 120, people: 8 } as const, PARTS = Object.keys(PART) as Part[];
interface Sums { e: number[]; h: number[]; n: number[] }
const empty = (p: Part): Sums => ({ e: new Array(LAG[p] + 1).fill(0), h: new Array(LAG[p] + 1).fill(0), n: new Array(LAG[p] + 1).fill(0) });
const found = await share(import.meta.url, () => PEOPLE.map((seed) => ({ seed })), ({ seed }) => {
  const live = liveWith(), p = live.point as Point, push = p.push.bind(p), out = Object.fromEntries(PARTS.map((q) => [q, empty(q)])) as Record<Part, Sums>;
  const past = Object.fromEntries(PARTS.map((q) => [q, []])) as unknown as Record<Part, { z: Float32Array; e: Float32Array }[]>;
  let on = false;
  p.push = (z, e, part, w = 1, drawn = null) => {
    if (on) {
      const { from, to } = PART[part], q = past[part], now = { z: z.slice(), e: e.slice(from, to) }, s = out[part];
      q.unshift(now);
      if (q.length > LAG[part] + 1) q.pop();
      q.forEach((x, lag) => {
        let a = 0, d = 0;
        for (let c = 0; c < to - from; c++) a += now.e[c] * x.e[c];
        for (let c = 0; c < Z; c++) d += (now.z[c] - x.z[c]) ** 2;
        (s.e[lag] += a), (s.h[lag] += a * Math.exp(-d / (2 * W.hyper.l2))), s.n[lag]++;
      });
    }
    return push(z, e, part, w, drawn);
  };
  for (const r of day(seed, 0)) live.step(r);
  p.leave(), (on = true);
  for (const r of day(seed, 1)) live.step(r);
  return out;
});
const rows = Object.fromEntries(PARTS.map((p) => {
  const t = empty(p);
  for (const f of found) for (const k of ["e", "h", "n"] as const) f[p][k].forEach((v, i) => (t[k][i] += v));
  const rho = (x: number[]) => x.map((v, i) => (t.n[i] ? v / t.n[i] / (x[0] / t.n[0]) : 0)), e = rho(t.e), h = rho(t.h), upTo = (x: number[], m: number) => x.slice(1, m + 1).reduce((a, v) => a + 2 * v, 1);
  const at = [1, 5, 9, 10, 20, 60, 120, 200, 600].filter((m) => m <= LAG[p]);
  return [p, { pushes: t.n[0], alike: Object.fromEntries(at.map((m) => [m, round(h[m], 3)])), inflated: Object.fromEntries(at.map((m) => [m, round(upTo(h, m), 1)])), withoutPlace: Object.fromEntries(at.map((m) => [m, round(upTo(e, m), 1)])) }];
}));
for (const [p, v] of Object.entries(rows)) console.log(p, `${v.pushes} pushes; alike at lag`, JSON.stringify(v.alike), "\n   the sum varies so many times as much, counting lags up to", JSON.stringify(v.inflated), "\n   the same without asking where", JSON.stringify(v.withoutPlace));
keep("looks", rows);
