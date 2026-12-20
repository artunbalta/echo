/**
 * How well it guesses, kept honestly (section 8.2, 8.3).
 *
 * The raw surprise falls when somebody merely stands still, so it proves nothing. What counts is how much less
 * surprised the point is than three others who saw the same moment: people in general, a copycat, and somebody
 * else's point. Each question is kept apart, and each is kept twice: the whole guess over all moments, and, where
 * something changed, which change it was, given that there was one (guess.ts says why it is asked that way).
 *
 * "It knows you" may only be said when all three are beaten at the changes, by more than luck, and people in general
 * over all moments too: one-sided 95 %, over stretches of time, because neighbouring ticks are nearly the same tick.
 * All of them have to be beaten at once, so no correction for asking three times is needed: the chance of saying it
 * wrongly is at most that of the hardest one alone.
 *
 * TWO BOUNDS, because there are two ways of looking. `over` is for looking once, at the end of a day. But the claim is
 * asked for again and again while somebody plays, and a bound that is wrong one time in twenty at any ONE moment is
 * wrong at SOME moment of the hour in one hour out of four (scripts/math/cover.ts). So `knows` goes by a wider one that
 * holds at every moment at once, over whole minutes (docs/MATH.md, 9).
 */
export const ASKED = ["body", "eye", "act", "goal", "people"] as const;
export type Asked = (typeof ASKED)[number];
/** Who guesses: the point, people in general, the copycat, another's point. */
export const WHO = ["me", "general", "copy", "other"] as const;

/** Seconds in a stretch, stretches in "the last five minutes". */
export const STRETCH_S = 10;
export const RECENT = 30;
/**
 * For the claim that may be asked for at any moment: stretches in a minute, and how many minutes with an answer in them
 * before anything is said. Acts are few and some count for much, so a mean over ten minutes of them is not yet as tame
 * as the bound takes it to be: it was wrong in eight evenings of a hundred, after twenty minutes in fewer than five.
 */
const MINUTE = 6;
const MINUTES: Record<Asked, number> = { body: 10, eye: 10, act: 20, goal: 10, people: 10 };
/**
 * How many standard errors below what was found a one-sided 95 % bound lies that holds at every moment at once: a
 * confidence sequence (Waudby-Smith and others 2021, its one-sided form), narrowest at a quarter of an hour. About 2.8
 * where looking once needs 1.645: whoever looks whenever they like needs about three times the evidence.
 */
export const always = (groups: number): number => {
  const x = groups * 0.42192;
  return Math.sqrt(((2 * (x + 1)) / x) * Math.log(1 + Math.sqrt(x + 1) / 0.1));
};
const Q = ASKED.length;
/** Per question: n, four sums; then the same for which change it was. */
const F = 10;

export interface Line {
  n: number;
  me: number;
  general: number;
  copy: number;
  other: number;
}
/** Lower ends of the one-sided 95 % interval of how much better the point is than each rival, bits. */
export interface Over {
  general: number;
  copy: number;
  other: number;
}
export interface Told {
  all: Line;
  /** Where something changed: which change, given one. */
  change: Line;
  over: Over | null;
  overAll: Over | null;
}

export class Score {
  /** One row per ten seconds of this session: every stretch is kept, none is smoothed. */
  readonly stretches: Float64Array[] = [];
  private since = -1e9;

  /** The surprise of the four who guess (WHO), over the whole guess and, where something changed, at which change. */
  add(q: number, all: ArrayLike<number>, which: ArrayLike<number> | null, t: number): void {
    if (t - this.since >= STRETCH_S || t < this.since) {
      this.stretches.push(new Float64Array(Q * F));
      this.since = t;
      // twenty hours of stretches is the most that is kept
      if (this.stretches.length > 7200) this.stretches.shift();
    }
    const s = this.stretches[this.stretches.length - 1], o = q * F;
    s[o]++;
    for (let k = 0; k < 4; k++) s[o + 1 + k] += all[k];
    if (!which) return;
    s[o + 5]++;
    for (let k = 0; k < 4; k++) s[o + 6 + k] += which[k];
  }

  private line(from: number, o: number): Line {
    const a = [0, 0, 0, 0, 0];
    for (let i = from; i < this.stretches.length; i++) for (let k = 0; k < 5; k++) a[k] += this.stretches[i][o + k];
    const n = a[0] || 1;
    return { n: a[0], me: a[1] / n, general: a[2] / n, copy: a[3] / n, other: a[4] / n };
  }

  told(q: Asked, recent = false): Told {
    const o = ASKED.indexOf(q) * F, from = recent ? Math.max(0, this.stretches.length - RECENT) : 0;
    return { all: this.line(from, o), change: this.line(from, o + 5), over: this.over(o + 5, from), overAll: this.over(o, from) };
  }

  /**
   * Lower end of how much less surprised the point is than one rival, bits: the sum of the differences over the sum of
   * the moments, and how it varies from one group of `by` stretches to the next (the delta method for a ratio). NaN with
   * fewer than `least` groups in which anything was asked.
   */
  private low(o: number, rival: number, from: number, by: number, least: number, width: (groups: number) => number): number {
    let n = 0, d = 0, m = 0, nn = 0, nd = 0, dd = 0;
    for (let i = from; i + by <= this.stretches.length; i += by) {
      let a = 0, b = 0;
      for (let k = i; k < i + by; k++) {
        const s = this.stretches[k];
        (a += s[o]), (b += s[o + rival] - s[o + 1]);
      }
      if (a) (n += a), (d += b), (nn += a * a), (nd += a * b), (dd += b * b), m++;
    }
    if (m < least) return NaN;
    const r = d / n;
    return r - width(m) * Math.sqrt((Math.max(0, dd - 2 * r * nd + r * r * nn) * m) / ((m - 1) * n * n));
  }
  private over(o: number, from: number): Over | null {
    const low = (rival: number) => this.low(o, rival, from, 1, RECENT, () => 1.645), general = low(2);
    return Number.isNaN(general) ? null : { general, copy: low(3), other: low(4) };
  }

  /** All three beaten where something changed, and people in general over all moments, at this question: at whatever moment it is asked. */
  knows(q: Asked): boolean {
    const o = ASKED.indexOf(q) * F, low = (at: number, rival: number) => this.low(at, rival, 0, MINUTE, MINUTES[q], always);
    return low(o + 5, 2) > 0 && low(o + 5, 3) > 0 && low(o + 5, 4) > 0 && low(o, 2) > 0;
  }

  /** The curve: per stretch, the surprise of the point and of people in general at a question. NaN where nothing was asked. */
  curve(q: Asked, change = false): { me: Float32Array; general: Float32Array; n: Uint16Array } {
    const o = ASKED.indexOf(q) * F + (change ? 5 : 0), m = this.stretches.length;
    const me = new Float32Array(m), general = new Float32Array(m), n = new Uint16Array(m);
    this.stretches.forEach((s, i) => {
      n[i] = s[o];
      me[i] = s[o] ? s[o + 1] / s[o] : NaN;
      general[i] = s[o] ? s[o + 2] / s[o] : NaN;
    });
    return { me, general, n };
  }

  save(): Float64Array {
    const out = new Float64Array(this.stretches.length * Q * F);
    this.stretches.forEach((s, i) => out.set(s, i * Q * F));
    return out;
  }
  restore(a: Float64Array): void {
    this.stretches.length = 0;
    for (let i = 0; i + Q * F <= a.length; i += Q * F) this.stretches.push(a.slice(i, i + Q * F));
    this.since = -1e9;
  }
}
