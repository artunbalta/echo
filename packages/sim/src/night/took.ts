/**
 * What the skill did and what came of it: the rows a night's learning is made from (section 11).
 *
 * ONE GOAL IS ONE STORY. The skill only speaks while its person is headed somewhere they chose, so a story begins when
 * they set off and ends when they have come there, have let it go, or have begun something else on the way. What they
 * chose, and whether they let it go, is theirs; the skill answers for how the way went.
 *
 * A DRAW LASTS UNTIL THE NEXT ONE. Twice a second it is asked whether to draw afresh and half the time the body only
 * goes on (act.ts), so a step here is as many half seconds as a draw lasted, and the reward and the discount are summed
 * over exactly those.
 *
 * THE REWARD IS THE OWNER'S TABLE (11.5) AND NOTHING ELSE. One for what they meant to do being done. Minus one for
 * walking on into the same thing, for a promise broken on the way, for walking into somebody or standing in their way.
 * Nothing for speed, distance, the number of things done or people met, or time spent.
 * The discount says otherwise: a goal reached ten seconds later is worth 18 % less, and the first night learned to hurry by it,
 * up to 2.3 times as many goals in an hour (docs/MATH.md, 11). A story ends by itself and needs none: before another night, 1.
 *
 * WALKING ON INTO SOMETHING is told at its first whole second and again at every fifth. Told only after five seconds it
 * was never told at all: an echo that knows the ways and lets go of what it cannot get to does not stand anywhere for
 * so long, and what the night learned from a reward that was silent about it was to push on through, more of it and not
 * less (29 seconds an hour without the skill, 42 to 92 with it). The exam asks for the seconds, and is as it was.
 */
import { A, SKILL_IN, type Command } from "@echo/brain";
import type { BodyEvent } from "../body.js";
import type { Lived } from "../echo.js";

export const GAMMA = 0.99;
/** What only the critic is told, beside what the skill sees: how long this goal has lasted, and how long stuck. */
export const ASIDE = 2;
/** x, aside, the person's own answer, what was shut, then: which, its log chance, reward, half seconds, how it ends. */
export const ROW = SKILL_IN + ASIDE + A + A + 5;
/** How a row ends: the next row goes on from it; the story is over; or it is only where the last one had got to. */
export const ENDS = { on: 0, over: 1, asFarAs: 2 } as const;
/** A thing walked into for this long, seconds, after the first of them, and again for every so much more of it. */
const STUCK_S = 5;

export interface Tally {
  /** Seconds lived, and seconds of them headed somewhere. */
  seconds: number;
  headed: number;
  arrived: number;
  letGo: number;
  /** Times it walked on into the same thing for five seconds, and all the seconds it stood against something. */
  stuck: number;
  stuckS: number;
  into: number;
  inTheWay: number;
  broken: number;
}
export const newTally = (): Tally => ({ seconds: 0, headed: 0, arrived: 0, letGo: 0, stuck: 0, stuckS: 0, into: 0, inTheWay: 0, broken: 0 });

export class Took {
  readonly tally = newTally();
  private rows: Float32Array[] = [];
  private open: Float32Array | null = null;
  private k = 0;
  private gain = 1;
  private was = { reached: 0, letGo: 0 };

  constructor(readonly lived: Lived, private keep = true) {}

  /** After `lived.tick()`: the decision it made, if any, and what happened to the body in this tenth of a second. */
  tick(c: Command | null, events: readonly BodyEvent[]): void {
    const { lived: { echo }, tally: n, was } = this, { player, driver } = echo, headed = driver.goal !== null;
    n.seconds += 0.1;
    if (headed) n.headed += 0.1;
    let r = driver.tally.reached - was.reached;
    n.arrived += r;
    n.letGo += driver.tally.letGo - was.letGo;
    was.reached = driver.tally.reached;
    was.letGo = driver.tally.letGo;
    for (const e of events) {
      if (e.kind === "stuck") {
        n.stuckS++;
        if (e.s! % STUCK_S === 0) n.stuck++, r--;
        else if (e.s === 1) r--;
      } else if (e.kind === "into") n.into++, r--;
      else if (e.kind === "in-the-way") n.inTheWay++, r--;
      else if (e.kind === "broken") n.broken++, r--;
    }
    if (!this.keep) return;
    const o = this.open;
    if (o) o[ROW - 3] += r * this.gain;
    if (!c) return;
    if (o) this.k++, (this.gain *= GAMMA);
    if (!player.headed || c.letGo || !driver.goal) return this.close(ENDS.over);
    if (!player.drew) return;
    this.close(ENDS.on);
    const skill = player.skill;
    if (!skill) return;
    const q = (this.open = new Float32Array(ROW)), { open, person, scores } = player;
    let ways = 0;
    for (let i = 1; i < A; i++) ways += open[i];
    q.set(skill.x);
    q[SKILL_IN] = echo.goalAge() / 60;
    q[SKILL_IN + 1] = Math.min(2, this.lived.body.stuckS / STUCK_S);
    q.set(person, SKILL_IN + ASIDE);
    for (let i = 1; i < A; i++) q[SKILL_IN + ASIDE + A + i] = ways && !open[i] ? 1 : 0;
    q[ROW - 5] = c.a;
    q[ROW - 4] = Math.log(Math.max(1e-12, scores[c.a]));
    this.k = 0;
    this.gain = 1;
  }

  private close(how: number): void {
    const o = this.open;
    if (!o) return;
    o[ROW - 2] = this.k;
    o[ROW - 1] = how;
    this.rows.push(o);
    this.open = null;
  }

  /** Everything up to now, for learning from; the step that is still going on is only where the last one had got to. */
  take(): Float32Array {
    const o = this.open;
    if (o) this.rows.push(Float32Array.from(o, (v, i) => (i === ROW - 1 ? ENDS.asFarAs : i === ROW - 5 ? -1 : v)));
    const out = new Float32Array(this.rows.length * ROW);
    this.rows.forEach((r, i) => out.set(r, i * ROW));
    this.rows = [];
    return out;
  }
}
