/**
 * The ways people differ, measured (docs/MATH.md, 14).
 *
 *   node --import tsx scripts/math/ways.ts --records <folder> --weights <file> --what one|days [--people 8]
 *
 * one    one place for all four questions against a place for each, under a network that was taught one set of ways for
 *        all (an older one): the same ways, the same days, only where the pushes go differs.
 * days   somebody's two days learned apart, each from nothing, and a night after each: do the two say the same of who they
 *        are, as nearly as each says it is sure? (s1 - s2)' (P1 + P2)^-1 (s1 - s2) / k is 1 at most if so. And whose second
 *        day is nearest to whose first, going by the place alone: what somebody who holds a compiled copy could do with it.
 */
import { LOOK, PART, PARTS, Place, Ways, type Live, type Part } from "../../src/index";
import { PEOPLE, W, arg, both, day, keep, lines, liveWith, mean, netWith, round, share, twoDays, type TwoDays } from "./common";

const what = arg("what", "days");
type Job = { seed: number; way?: string };
interface Found { two?: TwoDays; known?: number; far?: number; days?: { c: number[]; P: number[]; known: number[]; today: { known: number; far: number } }[] }

/** One place for all questions: what was learned of any of them moves what is said of every other. Otherwise src/ways.ts to the letter. */
class Shared {
  readonly c: Float64Array;
  readonly P: Float64Array;
  private h: Float64Array;
  constructor(readonly ways: Ways) { const { k, r } = ways; (this.c = new Float64Array(k)), (this.P = Float64Array.from(ways.spread.subarray(0, k * k))), (this.h = new Float64Array(r)); }
  ask(z: Float32Array): void {
    const { q, b, r } = this.ways;
    for (let i = 0, u = 0; i < r; i++) { let s = b[i]; for (let j = 0; j < z.length; j++) s += q[u++] * z[j]; this.h[i] = Math.tanh(s); }
  }
  lean(from: number, to: number, out: Float32Array): void {
    const { ways: { who, M, every, k, r }, c, h } = this, v = new Float64Array(r);
    for (let i = 0, u = 0; i < r; i++) { let s = 0; for (let j = 0; j < k; j++) s += who[u++] * c[j]; v[i] = s * h[i]; }
    for (let o = from; o < to; o++) { let s = 0; for (let i = 0, u = o * r; i < r; i++) s += M[u++] * v[i]; for (let j = 0, u = o * k; j < k; j++) s += every[u++] * c[j]; out[o] += s; }
  }
  private back(e: Float32Array, from: number, to: number): Float64Array {
    const { ways: { who, M, every, k, r }, h } = this, v = new Float64Array(r), u1 = new Float64Array(k);
    for (let o = from; o < to; o++) { const x = e[o]; if (!x) continue; for (let i = 0, u = o * r; i < r; i++) v[i] += x * M[u++]; for (let j = 0, u = o * k; j < k; j++) u1[j] += x * every[u++]; }
    for (let i = 0, u = 0; i < r; i++) { const x = v[i] * h[i]; for (let j = 0; j < k; j++) u1[j] += x * who[u++]; }
    return u1;
  }
  readonly s = null;
  push(part: Part, e: Float32Array, drawn: Float32Array | null, tau: number): void {
    const { from, to } = PART[part], { P, c } = this, n = c.length, mul = (u: Float64Array) => { const y = new Float64Array(n); for (let i = 0, o = 0; i < n; i++) { let s = 0; for (let j = 0; j < n; j++) s += P[o++] * u[j]; y[i] = s; } return y; };
    for (let o = 0; drawn && o < drawn.length; o += this.ways.out) { const u = this.back(drawn.subarray(o, o + this.ways.out), from, to), Pu = mul(u); let s = 0; for (let i = 0; i < n; i++) s += u[i] * Pu[i]; const g = tau / (1 + tau * s); for (let i = 0, o = 0; i < n; i++) { const a = g * Pu[i]; for (let j = 0; j < n; j++) P[o++] -= a * Pu[j]; } }
    const s = mul(this.back(e, from, to));
    for (let i = 0; i < n; i++) c[i] += tau * s[i];
  }
  fade(): void {}
  loosen(by: number): void { for (let i = 0; i < this.P.length; i++) this.P[i] += by * (this.ways.spread[i] - this.P[i]); }
  known(): number { return NaN; }
  far(): number { return NaN; }
  unsure(): { first: number; now: number } { return { first: 1, now: 1 }; }
}

const NAMES = ["a place for each question", "one place for all", "without a place"];
const jobs = (): Job[] => (what === "days" ? PEOPLE.map((seed) => ({ seed })) : NAMES.flatMap((way) => PEOPLE.map((seed) => ({ seed, way }))));
const found = await share<Job, Found>(import.meta.url, jobs, ({ seed, way }) => {
  if (what === "days") {
    const days = [0, 1].map((d) => {
      const live: Live = liveWith();
      for (const r of day(seed, d)) live.step(r);
      const p = live.point.place!, s = p.save(), l = p.lasting();
      return { c: [...l.c], P: [...(l.Ps ?? l.P)], known: [...s.subarray(s.length - PARTS.length)].map((v) => v * p.ways.k), today: { known: p.known(), far: p.far() } };
    });
    return { days };
  }
  const { still, on, live } = twoDays(seed, {}, (l) => {
    if (way === "one place for all") l.point.place = new Shared(Ways.of(l.net)!) as unknown as Place;
    if (way === "without a place") l.point.place = null;
  });
  return { two: { still, on }, known: live.point.place?.known(), far: live.point.place?.far() };
});
if (what !== "days") {
  const n = PEOPLE.length, rows = NAMES.map((name, i) => { const f = found.slice(i * n, (i + 1) * n); return { name, known: round(mean(f.map((x) => x.known ?? NaN)), 1), far: round(mean(f.map((x) => x.far ?? NaN)), 1), two: f.map((x) => x.two!) }; });
  for (const r of rows) console.log(r.name + (Number.isNaN(r.known) ? "" : `: known ${r.known}, lies ${r.far} out`) + lines(r.two));
  keep("ways-one", rows.map(({ two, ...r }) => ({ ...r, ...both(two) })));
} else {
  const ways = Ways.of(netWith())!, k = ways.k, n = PEOPLE.length;
  const solve = (A: Float64Array, y: number[]): Float64Array => {
    const m = y.length, M = Float64Array.from(A), x = Float64Array.from(y);
    for (let i = 0; i < m; i++) for (let r = i + 1; r < m; r++) { const f = M[r * m + i] / M[i * m + i]; if (f) { for (let c = i; c < m; c++) M[r * m + c] -= f * M[i * m + c]; x[r] -= f * x[i]; } }
    for (let i = m - 1; i >= 0; i--) { for (let c = i + 1; c < m; c++) x[i] -= M[i * m + c] * x[c]; x[i] /= M[i * m + i]; }
    return x;
  };
  type Day = NonNullable<Found["days"]>[number];
  const apart = (a: Day, b: Day, q: number): number => { const P = Float64Array.from({ length: k * k }, (_, i) => a.P[q * k * k + i] + b.P[q * k * k + i]), d = Array.from({ length: k }, (_, i) => a.c[q * k + i] - b.c[q * k + i]), x = solve(P, d); return d.reduce((s, v, i) => s + v * x[i], 0); };
  const D = found.map((f) => f.days!), all = (a: Day, b: Day) => PARTS.reduce((s, _, q) => s + apart(a, b, q), 0);
  const per = Object.fromEntries(PARTS.map((part, q) => {
    const own = D.map(([a, b]) => apart(a, b, q) / k), other = D.map(([a], i) => apart(a, D[(i + 1) % n][1], q) / k), known = mean(D.flatMap((d) => d.map((x) => x.known[q])));
    const hit = D.filter(([, b], i) => D.every(([a], j) => j === i || apart(a, b, q) > apart(D[i][0], b, q))).length;
    return [part, { own: round(mean(own), 2), other: round(mean(other), 2), known: round(known, 1), nearest: hit }];
  }));
  const hit = D.filter(([, b], i) => D.every(([a], j) => j === i || all(a, b) > all(D[i][0], b))).length;
  const out = (x: Day): number => PARTS.reduce((s, _, q) => { const c = x.c.slice(q * k, (q + 1) * k), y = solve(Float64Array.from(ways.spread.subarray(q * k * k, (q + 1) * k * k)), c); return s + c.reduce((a, v, i) => a + v * y[i], 0); }, 0);
  const of = (f: (x: Day) => number) => round(mean(D.flatMap((d) => d.map(f))), 1), lies = of(out), known = of((x) => x.known.reduce((a, v) => a + v, 0)), day1 = { known: of((x) => x.today.known), lies: of((x) => x.today.far) };
  for (const [q, v] of Object.entries(per)) console.log(q.padEnd(7), `known ${v.known} of ${k}; one person's two days lie ${v.own} apart (${round(v.known / k, 2)} if it is as unsure as it says), two people's ${v.other}; nearest first day is their own for ${v.nearest} of ${n}`);
  console.log(`all four: their own for ${hit} of ${n}; who they are lies ${lies} out where ${known} is known, and how they were that day ${day1.lies} where ${day1.known} is (the same, if S and E are how people lie)`);
  keep("ways-days", { people: n, k, per, nearest: hit, lies, known, thatDay: day1, look: { ...LOOK, ...W.hyper.look } });
}
