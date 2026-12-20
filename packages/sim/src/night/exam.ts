/**
 * The night's exam (sections 11.7 and 17, T6): in villages the skill has never been in, with the same people in the same
 * places, once without it and once for each leash. Two things are asked, and it must pass both:
 *
 *   does it go better?      the seconds stood against something while wanting to go are halved
 *   is it still them?       asked of ten points, its own and nine others drawn, whose walking is this: the echo is taken
 *                           for its own person no more than ten points less often than without the skill
 *
 * The two are asked of different walks. An echo stands against something for some seconds in an hour, so an hour each is
 * walked to count them (twelve hours in all, as on 20 December 2026, cannot tell half from luck). Whose walking it is
 * shows in ten minutes, but it takes many echoes to see ten points in a hundred: 72 know them to within eleven.
 *
 * Of the leashes that pass, the tightest is used: nobody is bent further than it takes.
 */
import { ASKED, Net, Skill, Whose, fnv, rng, type SkillWeights } from "@echo/brain";
import { Lived } from "../echo.js";
import { openVillage } from "../village.js";
import { leanOf, type Who } from "./rooms.js";
import { Took, type Tally } from "./took.js";

export interface ExamJob {
  id: number;
  cell: string;
  day: number;
  hour: number;
  seed: string;
  seconds: number;
  /** Which of the people walk in it, one body each. */
  who: number[];
  /** 0: without a skill. */
  leash: number;
  /** Of how many points it is asked whose walking it is, their own among them. 0: nobody is asked. */
  among: number;
}
export interface ExamRow {
  job: number;
  leash: number;
  who: number;
  tally: Tally;
  /** Whom its walking was taken for, and by how many bits; -1 where nobody was asked. */
  taken: number;
  by: number;
  /** Surprise of each of those asked, all questions together, bits; their own is the first. */
  bits: number[];
  asked: number[];
}

export function sit(net: Net, people: readonly Who[], skill: SkillWeights | null, j: ExamJob): ExamRow[] {
  const v = openVillage({ cell: j.cell, day: j.day, hour: j.hour, seed: j.seed });
  const guests = j.who.map((who, i) => {
    const key = `${j.seed}/${i}`, body = v.body({ ...v.somewhere(key), seed: key });
    const lived = new Lived(body, { net, lean: leanOf(net, people[who]), skill: skill && j.leash ? new Skill(skill, j.leash) : null, rand: rng(fnv(key)) });
    const asked = j.among ? [who, ...others(people.length, who, j.among - 1, rng(fnv(`${key}/others`)))] : [];
    return { who, lived, took: new Took(lived, false), asked, whose: j.among ? new Whose(net, asked.map((p) => leanOf(net, people[p]))) : null };
  });
  for (let k = Math.round(j.seconds * 10); k > 0; k--) {
    v.tick();
    for (const g of guests) {
      const c = g.lived.tick();
      g.took.tick(c, g.lived.body.drain());
      g.whose?.step(g.lived.row);
    }
  }
  return guests.map((g) => {
    const b = g.whose?.best() ?? { who: -1, by: 0 };
    return { job: j.id, leash: j.leash, who: g.who, tally: g.took.tally, taken: g.asked[b.who] ?? -1, by: b.by, bits: g.whose ? g.asked.map((_, i) => g.whose!.total(i)) : [], asked: g.whose ? ASKED.map((_, q) => g.whose!.asked[q]) : [] };
  });
}

/** So many of the others, each once, drawn. */
function others(many: number, but: number, n: number, rand: () => number): number[] {
  const all = Array.from({ length: many }, (_, i) => i).filter((i) => i !== but);
  for (let i = 0; i < n && i < all.length; i++) {
    const k = i + Math.floor(rand() * (all.length - i));
    [all[i], all[k]] = [all[k], all[i]];
  }
  return all.slice(0, n);
}

export interface Verdict {
  leash: number;
  /** Seconds stood against something for every hour headed somewhere; without the skill, and with it. */
  stuckWithout: number;
  stuckWith: number;
  /** Share of the goals set off for that were come to. */
  arrivedWithout: number;
  arrivedWith: number;
  /** Times an hour somebody was walked into or had their way stood in. */
  roughWithout: number;
  roughWith: number;
  /** Share of echoes taken for their own person. */
  ownWithout: number;
  ownWith: number;
  /** How many were asked about, and how many hours were walked to count the seconds, with the skill. */
  echoes: number;
  hours: number;
  passes: boolean;
  why: string;
}
const HALVED = 0.5;
const POINTS = 0.1;

export function judge(rows: readonly ExamRow[], leash: number): Verdict {
  const told = (of: readonly ExamRow[]) => {
    const asked = of.filter((r) => r.bits.length > 0), t = of.filter((r) => !r.bits.length).reduce((a, r) => ({ headed: a.headed + r.tally.headed, seconds: a.seconds + r.tally.seconds, stuckS: a.stuckS + r.tally.stuckS, arrived: a.arrived + r.tally.arrived, letGo: a.letGo + r.tally.letGo, rough: a.rough + r.tally.into + r.tally.inTheWay }), { headed: 0, seconds: 0, stuckS: 0, arrived: 0, letGo: 0, rough: 0 });
    return { stuck: (3600 * t.stuckS) / Math.max(1, t.headed), arrived: t.arrived / Math.max(1, t.arrived + t.letGo), rough: (3600 * t.rough) / Math.max(1, t.seconds), own: asked.filter((r) => r.taken === r.who).length / Math.max(1, asked.length), echoes: asked.length, hours: t.seconds / 3600 };
  };
  const a = told(rows.filter((r) => r.leash === 0)), w = rows.filter((r) => r.leash === leash), b = told(w);
  const better = b.stuck <= a.stuck * HALVED, same = a.own - b.own <= POINTS;
  return {
    leash, stuckWithout: a.stuck, stuckWith: b.stuck, arrivedWithout: a.arrived, arrivedWith: b.arrived, roughWithout: a.rough, roughWith: b.rough, ownWithout: a.own, ownWith: b.own, echoes: b.echoes, hours: b.hours, passes: better && same,
    why: better && same ? "stuck halved, and still themselves" : [better ? "" : `stuck ${b.stuck.toFixed(1)} s an hour against ${a.stuck.toFixed(1)}: not halved`, same ? "" : `taken for themselves ${(100 * b.own).toFixed(0)}% against ${(100 * a.own).toFixed(0)}%: more than ten points lost`].filter(Boolean).join("; "),
  };
}
/** The tightest leash that passes, or null: then the old skill stays. */
export function choose(rows: readonly ExamRow[], leashes: readonly number[]): { use: Verdict | null; all: Verdict[] } {
  const all = leashes.map((l) => judge(rows, l)).sort((a, b) => b.leash - a.leash);
  return { use: all.find((v) => v.passes) ?? null, all };
}
