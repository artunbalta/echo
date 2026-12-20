/**
 * Somebody invented, for good (section 12.1): a villager's point, drawn from the same endless space a person's point
 * moves in, out of nothing but a seed. The same seed is the same somebody in every browser, so nothing is kept.
 *
 * A point is a function from moments to leanings. To draw one at random is to draw a random function with the kernel's
 * own smoothness (a Gaussian process): alike moments lean alike, unlike ones have nothing to do with each other. No
 * row of it has a name, and none was chosen by anybody: there is no "brave" villager here, there is this one.
 *
 * NEVER A PLAYER. Nothing a person did goes in: the seed is the villager's own name in the society.
 *
 * Where the network was taught how people differ (ways.ts), a villager lies among them: their place along those ways is a
 * draw from how far apart people lie, and a little is their own and nobody else's. How far that is for real people is
 * not known yet, because nobody has played: it is measured from the invented walkers the network was trained on, and
 * will be from people when people have played and allowed it. A network that was not taught it has SPREAD instead.
 */
import { Waves } from "./compile.js";
import { fnv, gauss, rng } from "./kinds.js";
import type { Net } from "./net.js";
import { OUT } from "./point.js";
import { PART, PARTS } from "./row.js";
import { LOOK, Place, Ways, somewhere } from "./ways.js";

const WAVES = 256;
export const SPREAD = { everywhere: 0.35, here: 0.55 } as const;

export class Invented {
  private m: Float32Array;
  private every: Float32Array;
  private out = new Float32Array(OUT);
  private sum = new Float64Array(OUT);
  private static shared = new Map<string, Waves>();
  private waves: Waves;
  /** Where they lie among people. It never moves, so what does not hang on the moment is added up once: V c, for each question. */
  private place: { ways: Ways; v: Float64Array; h: Float64Array; vh: Float64Array } | null = null;

  constructor(readonly seed: string, net: Net, spread?: { everywhere: number; here: number }) {
    const { hyper, version } = net, key = version + ":" + hyper.l2;
    let w = Invented.shared.get(key);
    if (!w) Invented.shared.set(key, (w = new Waves(WAVES, hyper.l2, "villagers:" + version)));
    this.waves = w;
    const r = rng(fnv("somebody:" + seed)), ways = Ways.of(net), c = ways && somewhere(ways, () => gauss(r));
    spread ??= ways ? { everywhere: 0, here: Math.sqrt(hyper.look?.free ?? LOOK.free) } : SPREAD;
    this.every = Float32Array.from({ length: OUT }, () => gauss(r) * spread!.everywhere);
    if (ways && c) {
      const { k, r: R, who, every } = ways, v = new Float64Array(PARTS.length * R);
      PARTS.forEach((p, q) => {
        for (let i = 0; i < R; i++) for (let j = 0; j < k; j++) v[q * R + i] += who[(q * R + i) * k + j] * c[q * k + j];
        for (let o = PART[p].from; o < PART[p].to; o++) for (let j = 0; j < k; j++) this.every[o] += every[o * k + j] * c[q * k + j];
      });
      this.place = { ways, v, h: new Float64Array(R), vh: new Float64Array(R) };
    }
    // phi has length 1, so a table of unit numbers is a function that is 1 in size anywhere
    this.m = Float32Array.from({ length: WAVES * OUT }, () => gauss(r) * spread!.here);
  }

  lean(z: Float32Array): Float32Array {
    const { m, out, every, sum } = this, phi = this.waves.at(z);
    sum.set(every);
    // eight waves at a time: what is added up is fetched and put back an eighth as often
    for (let a = 0; a < WAVES; a += 8) {
      const o = a * OUT, p = phi[a], q = phi[a + 1], r = phi[a + 2], s = phi[a + 3], t = phi[a + 4], u = phi[a + 5], v = phi[a + 6], w = phi[a + 7];
      for (let c = 0; c < OUT; c++) {
        const i = o + c;
        sum[c] += p * m[i] + q * m[i + OUT] + r * m[i + 2 * OUT] + s * m[i + 3 * OUT] + t * m[i + 4 * OUT] + u * m[i + 5 * OUT] + v * m[i + 6 * OUT] + w * m[i + 7 * OUT];
      }
    }
    if (this.place) {
      // what `Place.lean` says, M ((V c) * tanh(Q z)) + M0 c, with the last of it already in `every`
      const { ways: { q, b, M, r: R }, v, h } = this.place;
      for (let i = 0, u = 0; i < R; i++) {
        let s = b[i];
        for (let j = 0; j < z.length; j++) s += q[u++] * z[j];
        h[i] = Math.tanh(s);
      }
      for (let n = 0; n < PARTS.length; n++) {
        const { from, to } = PART[PARTS[n]], { vh } = this.place;
        for (let i = 0; i < R; i++) vh[i] = v[n * R + i] * h[i];
        let o = from;
        for (; o + 4 <= to; o += 4) {
          let a = 0, b = 0, c = 0, d = 0;
          for (let i = 0, u = o * R; i < R; i++, u++) {
            const x = vh[i];
            a += M[u] * x;
            b += M[u + R] * x;
            c += M[u + 2 * R] * x;
            d += M[u + 3 * R] * x;
          }
          sum[o] += a;
          sum[o + 1] += b;
          sum[o + 2] += c;
          sum[o + 3] += d;
        }
        for (; o < to; o++) for (let i = 0, u = o * R; i < R; i++) sum[o] += M[u++] * vh[i];
      }
    }
    out.set(sum);
    return out;
  }
}
