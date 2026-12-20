/** What `differ.ts` and the tests read off somebody who is on their way somewhere, tick by tick, and whose other day a day is. */
import { whereabouts } from "@echo/planet";
import { DAY_TICKS, POSE, wrap, type Lives, type Scene } from "../src/index.js";

export const NAMES = ["stops a minute", "share standing", "log stop length", "head off the way", "head swing a second", "turning in half a second", "unevenness of pace"];
/** The numbers of one day; null for a day with less than a minute of walking in it. */
export type Day = number[] | null;

export class Count {
  /** Ticks on their way so far. */
  walk = 0;
  private still = 0;
  private stops = 0;
  private len: number[] = [];
  private on = 0;
  private off = 0;
  private swing = 0;
  private turn = 0;
  private v = 0;
  private v2 = 0;
  private go = 0;
  private h: number[] = [];
  private cam = NaN;
  tick(speed: number, heading: number, off: number): void {
    this.walk++;
    if (speed < 0.15) this.still++, this.on++;
    else {
      if (this.on >= 3) this.stops++, this.len.push(Math.log(this.on / 10));
      this.on = 0;
      this.go++;
      this.v += speed;
      this.v2 += speed * speed;
      this.off += Math.abs(off);
    }
    const cam = wrap(heading + off);
    if (this.cam === this.cam) this.swing += Math.abs(wrap(cam - this.cam));
    this.cam = cam;
    this.h.push(heading);
    if (this.h.length > 5) (this.turn += Math.abs(wrap(heading - this.h[0]))), this.h.shift();
  }
  cut(): void {
    this.on = 0;
    this.cam = NaN;
    this.h.length = 0;
  }
  out(): Day {
    const { go, walk } = this, m = this.v / go;
    if (go < 600) return null;
    return [this.stops / (walk / 600), this.still / walk, this.len.length > 1 ? this.len.reduce((a, b) => a + b, 0) / this.len.length : NaN, this.off / go, this.swing / (walk / 10), this.turn / go, Math.sqrt(Math.max(0, this.v2 / go - m * m)) / m];
  }
}

export const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;

/** The first half of everybody's days against everybody's second half: how many find their own first, how many among the first five, and how far down the list it is on average (0..1, by chance a half). */
export function whose(people: Day[][]): { n: number; right: number; five: number; rank: number } {
  const half = (p: Day[]): number[] | null => {
    const v = p.filter((d): d is number[] => !!d);
    return v.length ? NAMES.map((_, q) => mean(v.map((d) => d[q]).filter((x) => x === x))) : null;
  };
  const pairs = people.map((p) => [half(p.slice(0, p.length / 2)), half(p.slice(p.length / 2))]).filter((p): p is [number[], number[]] => !!p[0] && !!p[1]);
  const sd = NAMES.map((_, q) => {
    const x = pairs.flatMap((p) => [p[0][q], p[1][q]]).filter((y) => y === y), m = mean(x);
    return Math.sqrt(mean(x.map((y) => (y - m) ** 2))) || 1;
  });
  let right = 0, five = 0, rank = 0;
  pairs.forEach((p, i) => {
    const d = pairs.map((q) => NAMES.reduce((s, _, k) => { const e = (p[0][k] - q[1][k]) / sd[k]; return s + (e === e ? e * e : 2); }, 0)), r = d.filter((x) => x < d[i]).length;
    rank += r / (pairs.length - 1);
    if (!r) right++;
    if (r < 5) five++;
  });
  return { n: pairs.length, right, five, rank: rank / pairs.length };
}

/** A villager's day by their life, as it counts: what is the plan itself says nothing of them. */
export function dayOf(sc: Scene, L: Lives, i: number, walked: (ticks: number) => void = () => {}): Day {
  const p = sc.plans[i], c = new Count();
  for (let t = 0; t < DAY_TICKS; ) {
    const s = L.stretch(p.person, t)!;
    t = s.from + s.n;
    if (!s.at || s.plain) c.cut();
    else
      for (let k = 0; k < s.n; k++) {
        const w = whereabouts(p, (s.from + k) / DAY_TICKS, sc.boats, sc.moorings), o = k * POSE;
        if (w.activity === "walk" && w.visible) c.tick(s.at[o + 3], s.at[o + 2], s.at[o + 4]);
        else c.cut();
      }
  }
  walked(c.walk);
  return c.out();
}
