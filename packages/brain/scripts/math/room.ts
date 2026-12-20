/**
 * What it costs to hold a person in so many moments (docs/MATH.md, 5): how near is "the same moment", how many are held,
 * who gives way when the room is full, and what the nearest sum over ALL of them would have been worth. One day is
 * learned from, the next is judged: bits less surprised than people in general, a moment and a change.
 *
 *   node --import tsx scripts/math/room.ts [--records <folder> --weights <file>] [--what width|rule|all]
 */
import { LOOK, OUT, PART, POINT, Z, type Hyper, type Part, type Point } from "../../src/index";
import { PEOPLE, W, arg, both, keep, lines, mean, round, share, twoDays, type TwoDays } from "./common";

interface Way { same: number; cap?: number; times?: number; rule?: "gives way" | "least leaves" | "nearest takes it" | "all" }
const what = arg("what", "width"), slow = W.hyper.slow;
const WAYS: Way[] = {
  width: [0.8, 0.6, 0.4].flatMap((same) => [1, 2].map((times) => ({ same, times }))),
  rule: ([[0.8, 512], [0.8, 128]] as const).flatMap(([same, cap]) => (["gives way", "least leaves", "nearest takes it"] as const).map((rule) => ({ same, cap, rule }))),
  all: [0.8, 0.6].flatMap((same) => (["gives way", "all"] as const).map((rule) => ({ same, rule }))),
}[what] as Way[];

type Inside = { place: Point["place"]; n: number; cap: number; near: number; k: Float32Array; z: Float32Array; slow: Float32Array; fast: Float32Array; both: Float32Array; every: Float32Array; everyFast: Float32Array; everyBoth: Float32Array; counts: Float32Array; hyper: Hyper; giveWay(its: number): number; push: Point["push"] };
/** As it was until 20 December 2026: whoever holds least leaves, and takes it along. */
const least = (p: Inside) => (p.giveWay = () => { let s = Infinity, at = 0; for (let i = 0; i < p.n; i++) { let v = 0; for (let c = i * OUT; c < (i + 1) * OUT; c++) v += p.both[c] ** 2; if (v < s) (s = v), (at = i); } return at; });
/** Each push onto all that is held, K^-1 k(z): the nearest a sum of these moments can come to it (K^-1 kept up as they arrive). */
function ontoAll(p: Inside): void {
  let inv: Float64Array[] = [];
  p.push = (z: Float32Array, e: Float32Array, part: Part, w = 1, drawn: Float32Array | null = null) => {
    p.place?.push(part, e, drawn, w * (p.hyper.look?.[part] ?? LOOK[part]));
    const { from, to, count } = PART[part], h = p.hyper, gain = part === "body" ? 1 : h[part], n = p.n, c = new Float64Array(n + 1), kk = p.near < 0 ? 0 : p.k[p.near];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[i] += inv[i][j] * p.k[j];
    const fresh = kk < POINT.same && n < p.cap;
    if (fresh) {
      let s = 1.0001;
      for (let i = 0; i < n; i++) s -= p.k[i] * c[i];
      inv = Array.from({ length: n + 1 }, (_, a) => Float64Array.from({ length: n + 1 }, (_, b) => (a < n && b < n ? inv[a][b] + (c[a] * c[b]) / s : a === n && b === n ? 1 / s : -c[a === n ? b : a] / s)));
      p.z.set(z, n * Z), (p.k[n] = 1), (p.near = n), p.n++, c.fill(0), (c[n] = 1);
    }
    const seen = p.counts[p.near * 4 + count]++, rs = (gain * h.slow * w) / Math.sqrt(1 + seen / POINT.wear), rf = gain * h.fast * w, rb = gain * h.every * w;
    for (let i = 0; i < p.n; i++) for (let x = from, o = i * OUT; x < to; x++) { const v = e[x] * c[i]; (p.slow[o + x] += rs * v), (p.fast[o + x] += rf * v), (p.both[o + x] += (rs + rf) * v); }
    for (let x = from; x < to; x++) (p.every[x] += rb * e[x]), (p.everyFast[x] += rb * 0.5 * e[x]), (p.everyBoth[x] += rb * 1.5 * e[x]);
    return { at: p.near, fresh };
  };
}

interface Found extends TwoDays { held: number; kept: number; ms: number }
const found = await share<{ w: Way; seed: number }, Found>(import.meta.url, () => WAYS.flatMap((w) => PEOPLE.map((seed) => ({ w, seed }))), ({ w, seed }) => {
  (POINT as { same: number }).same = w.same;
  const t = w.times ?? 1, t0 = performance.now();
  let k2 = 0, pushes = 0;
  const { still, on, live } = twoDays(seed, { cap: w.cap, hyper: { slow: slow * t, fast: W.hyper.fast * t } }, (l) => {
    const p = l.point as unknown as Inside;
    if (w.rule === "least leaves") least(p);
    if (w.rule === "nearest takes it") p.giveWay = () => -1;
    if (w.rule === "all") ontoAll(p);
    const push = p.push.bind(p);
    p.push = (z, e, part, by, drawn) => { const k = p.near < 0 ? 0 : p.k[p.near], r = push(z, e, part, by, drawn); (k2 += r.fresh ? 1 : k * k), pushes++; return r; };
  });
  return { still, on, held: live.point.n, kept: k2 / pushes, ms: performance.now() - t0 };
});
const rows = WAYS.map((w, i) => { const f = found.slice(i * PEOPLE.length, (i + 1) * PEOPLE.length); return { w: { ...w, held: round(mean(f.map((x) => x.held)), 0), kept: round(mean(f.map((x) => x.kept)), 3), s: round(mean(f.map((x) => x.ms)) / 1000, 1) }, f }; });
for (const { w, f } of rows) console.log(JSON.stringify({ same: w.same, cap: w.cap, times: w.times, rule: w.rule }), `held ${w.held}, a push keeps ${w.kept.toFixed(2)} of its step, ${w.s} s` + lines(f));
keep("room-" + what, rows.map(({ w, f }) => ({ ...w, ...both(f) })));
