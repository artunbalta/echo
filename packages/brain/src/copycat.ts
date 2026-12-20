/**
 * The rival that only copies: "whatever they just did, they go on doing" (8.2). It learns the person too, by
 * counting how often what they were doing was what they did next, so to beat it a guess has to see something coming.
 */
import { A, B, SECTORS } from "./heads.js";
import type { Sight } from "./net.js";
import type { Guess } from "./guess.js";
import { DT } from "./tick.js";

/** Counts of "was doing i, then did j", leaning at first on "goes on", then on whatever this person does after anything. */
class Table {
  private c: Float32Array;
  private row: Float32Array;
  private all: Float32Array;
  private sum = 0;
  constructor(private n: number, private stay: number) {
    this.c = new Float32Array(n * n);
    this.row = new Float32Array(n);
    this.all = new Float32Array(n);
  }
  say(cur: number, out: Float32Array): void {
    const { n, stay } = this, floor = 1 / n;
    for (let j = 0; j < n; j++) {
      const often = (this.all[j] + floor) / (this.sum + 1);
      out[j] = (this.c[cur * n + j] + (j === cur ? stay : 0) + 2 * often) / (this.row[cur] + stay + 2);
    }
  }
  see(cur: number, y: number): void {
    this.c[cur * this.n + y]++;
    this.row[cur]++;
    this.all[y]++;
    this.sum++;
  }
}

export class Copycat {
  private a = new Table(A, 6);
  private b = new Table(B, 6);
  private jumps = 0.5;
  private ticks = 100;
  private lookStay = 4;
  private lookAll = 6;
  private lookNone = 1;
  private lookMove = 2;
  /** Acts: how many, in how many seconds one could have begun, and which. */
  private acts = 0.2;
  private seconds = 20;
  private which = new Map<number, number>();
  private goals = new Float32Array(SECTORS).fill(1);
  private goalThing = 2;
  private goalAll = SECTORS + 2;

  say(curA: number, curB: number, curLook: number, s: Sight, g: Guess): void {
    this.a.say(curA, g.a);
    this.b.say(curB, g.b);
    g.jump = this.jumps / this.ticks;
    // the eye goes on resting where it rests, or goes to nothing, or to any other thing alike
    const n = s.n, stay = this.lookStay / this.lookAll, none = this.lookNone / this.lookMove;
    for (let i = 0; i <= n; i++) g.look[i] = i === curLook ? stay : i === 0 ? (1 - stay) * none : ((1 - stay) * (curLook === 0 ? 1 : 1 - none)) / Math.max(1, n - (curLook > 0 ? 1 : 0));
    let all = 0;
    for (let i = 0; i <= n; i++) all += g.look[i];
    for (let i = 0; i <= n; i++) g.look[i] /= all;
    const rate = this.acts / this.seconds;
    let w = 0;
    for (let k = 0; k < s.pairs; k++) w += g.pair[k] = 0.5 + (this.which.get(s.pairAct[k]) ?? 0);
    g.total = rate;
    g.none = Math.exp(-DT * rate);
    for (let k = 0; k < s.pairs; k++) g.pair[k] = ((1 - g.none) * g.pair[k]) / w;
    const things = this.goalThing / this.goalAll;
    for (let i = 0; i < SECTORS; i++) g.goal[i] = this.goals[i] / this.goalAll;
    for (let i = 0; i < n; i++) g.goal[SECTORS + i] = things / n;
    if (!n) for (let i = 0; i < SECTORS; i++) g.goal[i] /= 1 - things;
  }
  soon(curA: number, a: number, curB: number, b: number, curLook: number, look: number, jump: number): void {
    this.a.see(curA, a);
    this.b.see(curB, b);
    this.jumps += jump;
    this.ticks++;
    this.lookAll++;
    if (look === curLook) this.lookStay++;
    else this.lookMove++, (this.lookNone += look === 0 ? 1 : 0);
  }
  act(s: Sight, y: number): void {
    this.seconds += DT;
    if (!y) return;
    this.acts++;
    const a = s.pairAct[y - 1];
    this.which.set(a, (this.which.get(a) ?? 0) + 1);
  }
  goal(y: number): void {
    this.goalAll++;
    if (y < SECTORS) this.goals[y]++;
    else this.goalThing++;
  }
}
