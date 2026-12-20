/**
 * When the shared network changes (C128; section 9.3 of the owner's instruction).
 *
 * A POINT IS WRITTEN IN THE MOMENTS OF ITS OWN NETWORK. Under another one the same numbers stand for other moments, and
 * what was learned at them was learned against what the old one said of people in general. So a point does not change
 * networks. Another is built, by playing the record this device keeps to the new network from its beginning.
 *
 * NOBODY WAITS FOR THAT, AND NOBODY IS WORSE OFF FOR IT. They go on with the network they have, at once and for as long as
 * this takes. Meanwhile, between their ticks and for no more than half of the worker's time, the record is played to both
 * networks, each beginning with nobody. Their last visit is where the two are compared: every moment of it is guessed
 * first and learned from after, under the one as under the other. The old one is played again too, because the point there
 * is has been through that visit already and would win by remembering it.
 *
 * THE NEW ONE IS TAKEN UNLESS IT WAS MORE SURPRISED. Then it learns what they did while it was being asked, and goes on in
 * the middle of their walk. If it was, this device stays with the old one and is not asked again until there is another.
 *
 * WHAT IS LOST ON THE WAY. The record reaches back twenty hours at most, and the newest two of them are played: a minute takes
 * the two networks most of a second on a good computer. And what somebody said was not them is in no record.
 */
import { Live, PACKED, SOURCE, T, TICK, unpack, type Net, type SkillWeights, type Weights } from "@echo/brain";

import type { KeptSession, Networks, Store } from "./store";

/** How much of the record is played again, minutes. */
const MOST_MINUTES = 120;
/** The visits at its end that the two are compared on: the last, and those before it until there is this much, minutes. */
const ASKED_MINUTES = 10;
/** With fewer changes than this in them nothing says that the new one is worse. */
const LEAST = 50;
/** So long at a time, and a rest as long after it, milliseconds. */
const SLICE_MS = 8;
/** Ticks that can be heard at once, without one that comes meanwhile being late. */
const AT_ONCE = 50;

/** Longer than this with nobody there, seconds, and today is over. */
const LEFT_S = 30 * 60;
/** Nobody for so long in a window that stood open: they may have played in another one, and time has gone by. */
export const NOBODY_S = 5;
/** Between two pages, less than this is no time at all: a reload is not a goodbye. */
const AWAY_S = 5 * 60;
/** And less than this is nothing to a point that takes months to fade. */
const SHORT_S = 3600;

/** So many seconds went by between two pages. */
export function between(live: Live, away: number): void {
  if (away > AWAY_S) live.point.leave(away);
  if (away > SHORT_S) live.point.fade(away);
}
/** So many seconds went by on one page with nobody there. */
export function within(live: Live, away: number): void {
  if (away > LEFT_S) live.point.leave(away);
  if (away > 1) live.point.fade(away);
}

/** A skill corrects the guesses of the network it was learned with, and no other's. */
export const fits = (skill: SkillWeights | null, net: string): SkillWeights | null => (skill?.net === net ? skill : null);

export class Across {
  private one: Live;
  private two: Live;
  private bits: [number, number] = [0, 0];
  private changes = 0;
  private asked = false;
  /** What happens meanwhile: ticks, and whatever else becomes of a point. */
  private tail: (ArrayBuffer | ((live: Live) => void))[] = [];
  private over = false;
  private rested = 0;
  private there = Infinity;
  private row = new Float32Array(TICK);

  /** `before`: the visits there had been when this page opened, at `at`. They are played again; what comes after them is told (`tick`, `too`). */
  constructor(
    private store: Pick<Store, "keys" | "minute">,
    private before: readonly KeptSession[],
    from: Weights | Net,
    to: Weights | Net,
    skill: SkillWeights | null,
    private at: number,
    private rest: (ms: number) => Promise<void>,
  ) {
    this.one = new Live({ weights: from, onScore: (_q, all) => void (this.asked && (this.bits[0] += all[0]!)) });
    this.two = new Live({ weights: to, skill: fits(skill, to.version), raw: true, onScore: (_q, all, which) => void (this.asked && ((this.bits[1] += all[0]!), which && this.changes++)) });
  }

  tick(buf: ArrayBuffer): void {
    if (!this.over) this.tail.push(buf.slice(0, PACKED));
  }
  too(what: (live: Live) => void): void {
    if (!this.over) this.tail.push(what);
  }
  stop(): void {
    this.over = true;
    this.tail.length = 0;
  }

  /** Which of the two, or null when it was stopped. */
  async weigh(): Promise<Networks | null> {
    const { store, one, two } = this, before = new Map(this.before.map((s) => [s.id, s]));
    const all = (await store.keys()).filter(([s]) => before.has(s)).slice(-MOST_MINUTES);
    let from = all.length;
    while (from > 0 && (all.length - from < ASKED_MINUTES || all[from - 1]![0] === all[from]![0])) from--;
    let last: KeptSession | null = null;
    for (let i = 0; i < all.length; i++) {
      const s = before.get(all[i]![0])!, m = await store.minute(...all[i]!);
      if (this.over) return null;
      if (last !== s) {
        if (last) for (const live of [one, two]) between(live, (s.at - last.until) / 1000);
        this.there = Infinity;
        last = s;
      }
      this.asked = i >= from;
      if (m && !(await this.play(m.data, m.n, [one, two]))) return null;
    }
    this.asked = false;
    if (last) between(two, (this.at - last.until) / 1000);
    this.there = Infinity;
    const { bits, changes } = this;
    return { at: this.at, from: one.net.version, to: two.net.version, taken: changes < LEAST ? Number.isFinite(bits[1]) : bits[1] <= bits[0], bits, changes };
  }

  /** The new one hears what they did meanwhile, and once there is nothing left to hear it is handed over, with no tick between. `busy`: not now. */
  async catchUp(busy: () => boolean, over: (live: Live) => void): Promise<void> {
    const { tail, two } = this;
    while (!this.over) {
      if (tail.length <= AT_ONCE && !busy()) {
        for (const x of tail.splice(0)) this.hear(x);
        return over(two);
      }
      const x = tail.shift();
      if (x === undefined || performance.now() >= this.rested) await this.breathe();
      if (x !== undefined && !this.over) this.hear(x);
    }
  }
  private hear(x: ArrayBuffer | ((live: Live) => void)): void {
    if (typeof x === "function") x(this.two);
    else this.two.tick(new DataView(x));
  }

  /** Some ticks, to each of them. False when it was stopped. */
  private async play(data: ArrayBuffer, n: number, lives: readonly Live[]): Promise<boolean> {
    const d = new DataView(data), { row } = this;
    for (let i = 0; i < n; i++) {
      if (performance.now() >= this.rested) await this.breathe();
      if (this.over) return false;
      for (const live of lives) live.tick(d, i * PACKED);
      unpack(d, i * PACKED, row);
      if (row[T.source] === SOURCE.away) continue;
      const away = row[T.t]! - this.there;
      this.there = row[T.t]!;
      if (away > NOBODY_S) for (const live of lives) within(live, away);
    }
    return true;
  }
  private async breathe(): Promise<void> {
    await this.rest(SLICE_MS);
    this.rested = performance.now() + SLICE_MS;
  }
}
