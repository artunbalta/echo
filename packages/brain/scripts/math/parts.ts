/**
 * What each part of the point is worth (docs/MATH.md, 2 and 14): where somebody is along the ways people differ, the
 * function h that has no last dimension, the one leaning that is the same everywhere, today's half; and, in h's place,
 * one more plain layer on the moment, M z + b, taught by the very same surprises. One day is learned from, the next is
 * judged.
 *
 *   node --import tsx scripts/math/parts.ts [--records <folder> --weights <file>]
 */
import { LOOK, OUT, PART, Z, type Hyper, type Part, type Place, type Point } from "../../src/index";
import { PEOPLE, W, both, keep, lines, share, twoDays, type TwoDays } from "./common";

/** A plain layer where the point has h: as many numbers as the point has leanings, times the numbers of a moment. */
class Layer {
  n = 0; seen = 0; ways = 0; near = -1;
  readonly k = new Float32Array(1);
  private z: Float32Array = new Float32Array(Z);
  private M = new Float32Array(OUT * Z);
  private b = new Float32Array(OUT);
  private row = new Float32Array(OUT);
  constructor(private h: Hyper, private rate: number, readonly place: Place | null) {}
  ask(z: Float32Array): void { (this.z = z), this.place?.ask(z); }
  lean(from = 0, to: number = OUT): Float32Array {
    for (let c = from; c < to; c++) { let s = this.b[c]; for (let i = 0, o = c * Z; i < Z; i++) s += this.M[o + i] * this.z[i]; this.row[c] = s; }
    this.place?.lean(from, to, this.row);
    return this.row;
  }
  push(z: Float32Array, e: Float32Array, part: Part, w = 1, drawn: Float32Array | null = null): { at: number; fresh: boolean } {
    this.place?.push(part, e, drawn, w * (this.h.look?.[part] ?? LOOK[part]));
    const { from, to } = PART[part], g = (part === "body" ? 1 : this.h[part]) * w;
    for (let c = from; c < to; c++) { const v = e[c] * g; if (!v) continue; for (let i = 0, o = c * Z; i < Z; i++) this.M[o + i] += this.rate * v * z[i]; this.b[c] += 1.5 * this.h.every * v; }
    return { at: 0, fresh: false };
  }
  fade(): void {}
  leave(): void { if (this.place?.s) this.place.anotherDay(); else this.place?.loosen(this.h.look?.day ?? LOOK.day); }
  settle(): number { return 0; }
  sure(): number { return 0; }
}
interface Way { name: string; place?: boolean; hyper?: Partial<Hyper>; rate?: number }
const h = W.hyper, none = { slow: 1e-12, fast: 1e-12 }, ways = !!W.mats["ways.q.weight"], faster = (by: number) => ({ slow: h.slow * by, fast: h.fast * by }), WAYS: Way[] = [
  { name: "the point as it is", place: true },
  ...(ways ? [
    { name: "the place alone, and b", place: true, hyper: none },
    { name: "the place, and a plain layer for h, 0.0001", place: true, rate: 0.0001 },
    { name: "h alone, at its own rates", place: false },
    { name: "h alone, 5 times as fast", place: false, hyper: faster(5) },
    { name: "h alone, 20 times as fast", place: false, hyper: faster(20) },
  ] : []),
  { name: "b alone", place: false, hyper: none },
  { name: "b alone, 20 times as fast", place: false, hyper: { ...none, every: h.every * 20 } },
  { name: "without today's half", place: true, hyper: { fast: 0 } },
  ...[0.0001, 0.0005].map((rate) => ({ name: `a plain layer alone, ${rate}`, place: false, rate })),
];
const found = await share<{ w: Way; seed: number }, TwoDays>(import.meta.url, () => WAYS.flatMap((w) => PEOPLE.map((seed) => ({ w, seed }))), ({ w, seed }) => {
  const { still, on } = twoDays(seed, { hyper: w.hyper }, (live) => {
    if (!w.place) live.point.place = null;
    if (w.rate) live.point = new Layer({ ...h, ...w.hyper }, w.rate, live.point.place) as unknown as Point;
  });
  return { still, on };
});
const of = (i: number) => found.slice(i * PEOPLE.length, (i + 1) * PEOPLE.length);
WAYS.forEach((w, i) => console.log(w.name + lines(of(i))));
keep("parts", WAYS.map((w, i) => ({ name: w.name, ...both(of(i)) })));
