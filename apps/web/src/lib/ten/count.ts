/**
 * Whose second day was whose (C127): the count of docs/paper/ANALYSIS-PLAN.md, section 4, over the walks at the table, by as many
 * workers as this computer can spare. First everybody's first day is learned from; then every second day is asked of everybody's
 * point. The control is the second half once more with the days handed round.
 */
import { countFriends, handedRound, type FriendCount, type SecondDay } from "@echo/brain";

import type { FromCounter, ToCounter } from "./say";
import { walkOf, type Friend } from "./table";

/** As much of a `Worker` as is used, so that a test can be one. */
export interface Counter {
  postMessage(m: ToCounter): void;
  onmessage: ((e: { data: FromCounter }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  terminate(): void;
}
export interface Counted extends FriendCount {
  net: string;
}

export class Counting {
  private crew: Counter[];
  private points: ArrayBuffer[] = [];
  private net = "";

  constructor(private people: readonly Friend[], spawn: () => Counter, cores: number) {
    this.crew = Array.from({ length: Math.max(1, Math.min(people.length, cores)) }, spawn);
  }

  /** Every place in the list once, whoever is free taking the next. */
  private each<T extends FromCounter>(make: (i: number) => Promise<ToCounter>, done: (m: T) => void): Promise<void> {
    const n = this.people.length;
    let next = 0, ready = 0;
    return new Promise<void>((ok, no) => {
      for (const w of this.crew) {
        const give = () => {
          if (next < n) void make(next++).then((m) => w.postMessage(m), no);
        };
        w.onerror = (e) => no(e instanceof Error ? e : new Error("a worker broke"));
        w.onmessage = ({ data }) => {
          if (data.kind === "failed") return no(new Error(data.why));
          this.net = data.net;
          done(data as T);
          if (++ready === n) ok();
          else give();
        };
        give();
      }
    });
  }
  private day = async (i: number, day: 1 | 2): Promise<ArrayBuffer> => {
    const b = await walkOf(this.people[i]!.id, day);
    if (!b) throw new Error(`${this.people[i]!.name}: no day ${day}`);
    return b;
  };

  /** `told`: how far it is, 0..1. */
  async run(told: (share: number) => void): Promise<Counted> {
    const n = this.people.length, days: SecondDay[] = [];
    let steps = 0;
    // a second day is asked of everybody's point, and takes about three times as long as learning a first
    const step = (by: number) => told((steps += by) / (4 * n));
    await this.each<Extract<FromCounter, { kind: "first" }>>(async (i) => ({ kind: "first", i, one: await this.day(i, 1) }), (m) => ((this.points[m.i] = m.point), step(1)));
    await this.each<Extract<FromCounter, { kind: "second" }>>(async (i) => ({ kind: "second", i, one: await this.day(i, 1), two: await this.day(i, 2), points: this.points }), (m) => ((days[m.i] = m.day), step(3)));
    return { ...countFriends(days), net: this.net };
  }

  /** The control: how many come out right when nobody has their own second day, for each of these drawn orders. After `run`. */
  async handedRound(seeds: readonly number[], told: (share: number) => void): Promise<number[]> {
    const n = this.people.length, out: number[] = [];
    let steps = 0;
    for (const s of seeds) {
      const whose = handedRound(n, s), days: SecondDay[] = [];
      await this.each<Extract<FromCounter, { kind: "second" }>>(async (i) => ({ kind: "second", i, one: await this.day(i, 1), two: await this.day(whose[i]!, 2), points: this.points }), (m) => ((days[m.i] = m.day), told(++steps / (n * seeds.length))));
      out.push(countFriends(days).t3.right);
    }
    return out;
  }

  end(): void {
    for (const w of this.crew) w.terminate();
  }
}
