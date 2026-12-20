/**
 * The villages a night is played in (section 11.7): many, unlike each other, and full of people who are not the same
 * person. Each worker keeps a few open and lets their bodies live on from one round of learning to the next; after a
 * while a village is left for another one, on another day, at another hour, in other weather.
 *
 * WHO LIVES IN THEM. Points: learned from those who allowed it, or invented ones. Four bodies in five play with the
 * skill as it now is and are learned from, each held to its own person by a leash of its own; one in five plays with
 * an older skill and teaches nothing, so that what is learned is not only how to get on with itself.
 */
import { Copy, Invented, Net, Skill, fnv, rng, type Compiled, type Mind, type SkillWeights } from "@echo/brain";
import { Lived } from "../echo.js";
import { openVillage, type Village } from "../village.js";
import { Took } from "./took.js";

/** A somebody: a compiled copy of a learned point, or a name to invent one from. */
export type Who = { copy: Compiled } | { invent: string };
export function leanOf(net: Net, who: Who, spread?: { everywhere: number; here: number }): Mind["lean"] {
  const w = "copy" in who ? new Copy(who.copy, net) : new Invented(who.invent, net, spread);
  return (z) => w.lean(z);
}

/** How strongly a body is held to its person, one of these for each (section 11.4). */
export const LEASHES = [0.02, 0.06, 0.2, 0.5] as const;
/** One body in so many plays with an older skill. */
const OLD = 5;
/** A village is left after this long, seconds of its own time. */
const STAY_S = 600;

export interface RoomPlan {
  cells: readonly string[];
  bodies: number;
  seed: string;
}
interface Guest {
  lived: Lived;
  took: Took;
  leash: number;
  old: boolean;
}

/** One village with its guests. */
export class Room {
  private v!: Village;
  private guests: Guest[] = [];
  private no = 0;
  private until = 0;

  constructor(readonly name: string, private net: Net, private plan: RoomPlan, private people: readonly Who[], private lean: (w: Who) => Mind["lean"]) {
    this.open();
  }

  private open(): void {
    const { plan, name } = this, r = rng(fnv(`${plan.seed}/${name}/${this.no++}`));
    // a few days only for each cell: the ground of a day is dear to work out and lent to everybody on it
    this.v = openVillage({ cell: plan.cells[Math.floor(r() * plan.cells.length)], day: 12480 + Math.floor(r() * 3) * 91, hour: 5 + r() * 16, seed: `${plan.seed}/${name}/${this.no}` });
    this.guests = Array.from({ length: plan.bodies }, (_, i) => {
      const key = `${name}/${this.no}/${i}`, body = this.v.body({ ...this.v.somewhere(key), seed: key });
      const lived = new Lived(body, { net: this.net, lean: this.lean(this.people[Math.floor(r() * this.people.length)]), skill: null, rand: rng(fnv(key)) });
      const old = i % OLD === OLD - 1;
      return { lived, took: new Took(lived, !old), leash: LEASHES[Math.floor(r() * LEASHES.length)], old };
    });
    this.until = STAY_S;
  }

  /** Live on for so long with this skill; `olds` are the ones before it. What was done, as rows. */
  play(seconds: number, skill: SkillWeights, olds: readonly SkillWeights[]): Float32Array[] {
    const out: Float32Array[] = [], take = () => {
      for (const g of this.guests) if (!g.old) out.push(g.took.take());
    };
    if (this.until <= 0) this.open();
    for (const g of this.guests) {
      const w = g.old && olds.length ? olds[fnv(`${this.name}/${g.lived.body.ref}/${this.until}`) % olds.length] : skill;
      g.lived.echo.player.skill = new Skill(w, g.leash);
    }
    for (let i = Math.round(seconds * 10); i > 0; i--) {
      this.v.tick();
      for (const g of this.guests) {
        const c = g.lived.tick();
        g.took.tick(c, g.lived.body.drain());
      }
    }
    this.until -= seconds;
    take();
    return out;
  }
  /** How it has gone since this was last asked, by leash. */
  tally(): { leash: number; old: boolean; tally: Took["tally"] }[] {
    return this.guests.map((g) => ({ leash: g.leash, old: g.old, tally: g.took.tally }));
  }
}
