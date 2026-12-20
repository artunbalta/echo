/**
 * The skill: how to get there without being stuck, learned by playing while nobody plays (section 11).
 *
 * A small correction added to what the person's own guess says about the next second, the same for everybody, and
 * nothing at first: on its first day the echo is exactly the person. It sees the moment, the way to the goal, what the
 * person would do and how strongly it is held to them, and it may only touch HOW the body goes. What they want, where
 * they head and which act they begin are drawn from the person, and no skill is ever asked about them (11.3).
 */
import { A } from "./heads.js";
import { Z, encodeF32 } from "./net.js";
import type { GoalNow } from "./act.js";
import { T } from "./tick.js";

/** The moment (64), the goal (5), what the person would do (33), the free ways (8), how long it has stood wanting to go, and the leash. */
export const SKILL_IN = Z + 5 + A + 8 + 2 + 1;
export const SKILL_H = 64;

export interface SkillWeights {
  version: string;
  from: string;
  /** The network it was learned with: it corrects that one's guesses and no other's. */
  net: string;
  leash: number;
  /** The world day from which it is in use; a day never changes skill half way (12.2). */
  fromDay?: number;
  mats: Record<string, { shape: number[]; data: string }>;
  measured?: unknown;
}
const decode = (s: string): Float32Array => {
  const b = atob(s), u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return new Float32Array(u.buffer);
};

export class Skill {
  readonly x = new Float32Array(SKILL_IN);
  private h = new Float32Array(SKILL_H);
  private g = new Float32Array(SKILL_H);
  readonly out = new Float32Array(A);
  readonly w: Record<string, Float32Array> = {};
  readonly version: string;
  constructor(readonly weights: SkillWeights, public leash = weights.leash) {
    this.version = weights.version;
    for (const [k, m] of Object.entries(weights.mats)) this.w[k] = decode(m.data);
  }

  /** What the skill is shown, written into `x`. `logp` is the person's own answer (log chances), goal and all. */
  static see(x: Float32Array, z: Float32Array, goal: GoalNow, logp: Float32Array, row: Float32Array, leash: number): void {
    let o = 0;
    for (let i = 0; i < Z; i++) x[o++] = z[i];
    const on = goal.has && !goal.reached;
    x[o++] = on ? Math.sin(goal.bearing) : 0;
    x[o++] = on ? Math.cos(goal.bearing) : 0;
    x[o++] = on ? Math.exp(-goal.distM / 3) : 0;
    x[o++] = on ? Math.exp(-goal.distM / 15) : 0;
    x[o++] = on ? 1 : 0;
    let m = -Infinity;
    for (let i = 0; i < A; i++) if (logp[i] > m) m = logp[i];
    for (let i = 0; i < A; i++) x[o++] = Math.max(-8, logp[i] - m) / 4;
    for (let i = 0; i < 8; i++) x[o++] = row[T.free + i] / 10;
    x[o++] = Math.min(1, row[T.stillS] / 5);
    x[o++] = row[T.speed] / 2;
    x[o++] = Math.log10(leash + 0.01);
  }

  private lin(name: string, x: Float32Array, nIn: number, out: Float32Array, nOut: number, tanh: boolean): void {
    const W = this.w[name + ".weight"], b = this.w[name + ".bias"];
    for (let j = 0, u = 0; j < nOut; j++) {
      let s = b[j];
      for (let i = 0; i < nIn; i++) s += W[u++] * x[i];
      out[j] = tanh ? Math.tanh(s) : s;
    }
  }

  /** Add the correction to the person's scores, in place. */
  correct(z: Float32Array, goal: GoalNow, scores: Float32Array, row: Float32Array): void {
    if (!goal.has || goal.reached) return;
    Skill.see(this.x, z, goal, scores, row, this.leash);
    this.lin("l0", this.x, SKILL_IN, this.h, SKILL_H, true);
    this.lin("l1", this.h, SKILL_H, this.g, SKILL_H, true);
    this.lin("l2", this.g, SKILL_H, this.out, A, false);
    for (let i = 0; i < A; i++) scores[i] += this.out[i];
  }
}

/** A skill that knows nothing yet: it corrects nothing. */
export function blankSkill(net: string, leash = 0.2): SkillWeights {
  const z = (shape: number[]) => ({ shape, data: encodeF32(new Float32Array(shape.reduce((a, b) => a * b, 1))) });
  return { version: "none", from: "nothing", net, leash, mats: { "l0.weight": z([SKILL_H, SKILL_IN]), "l0.bias": z([SKILL_H]), "l1.weight": z([SKILL_H, SKILL_H]), "l1.bias": z([SKILL_H]), "l2.weight": z([A, SKILL_H]), "l2.bias": z([A]) } };
}
