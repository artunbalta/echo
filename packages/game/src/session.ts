import { byId, estimate } from './irt.ts';
import { SCENES } from './scenes.gen.ts';
import type { Choice, Estimate, Lang, Scene, SelfReport, Situation } from './types.ts';

export const words = (s: string): number => s.trim().split(/\s+/).length;
/** What one answer is worth: less when it came faster than anyone can read, or when the same place was pressed over and over. */
export function weigh(choices: Choice[], lang: Lang = 'en'): Choice[] {
  return choices.map((c, i) => {
    const s = c.item ? undefined : byId.get(c.scene);
    let w = 1;
    if (s && typeof c.rt_ms === 'number') {
      const n = words(s.text[lang]);
      if (c.rt_ms < 600 && n > 20) w *= 0.25;
      else if (c.rt_ms < 1500 && n > 35) w *= 0.6;
    }
    if (sameSpot(choices.slice(0, i + 1))) w *= 0.5;
    return { ...c, weight: (c.weight ?? 1) * w };
  });
}
/** The same place pressed five times or more, ending here. */
export function sameSpot(cs: Choice[], run = 5): boolean {
  const t = cs.slice(-run);
  return t.length === run && t[0]!.position !== undefined && t.every((c) => c.position === t[0]!.position);
}
/** What the pairs of a family vary, and which side of it a scene is on: it can't be undone, a lot is at stake, people are watching. */
const varies = new Map<string, Set<keyof Situation>>();
for (const s of SCENES)
  if (s.pair) varies.set(s.family, (varies.get(s.family) ?? new Set()).add(s.pair.differs));
const STRONG = new Set<unknown>(['hard', 'irreversible', 'high', true, 'other']);
const side = (s: Scene): string =>
  [...(varies.get(s.family) ?? [])].map((k) => +STRONG.has(s.situation[k])).join('');
/**
 * How steady someone is: do the scenes of one family that differ only in their story pull the same way? 0 to 1, or null when it can't be told yet.
 * Two scenes of a pair differ in one thing on purpose, such as whether it can be undone. Answering those differently is what the pair is there to
 * find out, so only scenes on the same side of it are compared.
 */
export function steadiness(choices: Choice[]): number | null {
  const by = new Map<string, { pull: number; side: string }[]>();
  for (const c of choices) {
    const s = c.item ? undefined : byId.get(c.scene);
    const o = s?.options.find((x) => x.id === c.option);
    // the stops of the crossing and the days at work each ask something of their own, and a turn is asked to see what changes
    if (!s || !o || s.time || s.deck || s.twist) continue;
    const pull = Math.sign(o.evidence[s.parameter] ?? 0);
    const k = `${s.family} ${s.parameter}`;
    if (pull) by.set(k, [...(by.get(k) ?? []), { pull, side: side(s) }]);
  }
  let same = 0,
    n = 0;
  for (const v of by.values())
    for (let i = 0; i < v.length; i++)
      for (let j = i + 1; j < v.length; j++)
        if (v[i]!.side === v[j]!.side) {
          n++;
          same += +(v[i]!.pull === v[j]!.pull);
        }
  return n >= 4 ? same / n : null;
}
/** How heavily the game counts for this person: full weight unless their answers contradict each other. */
export const trust = (st: number | null): number =>
  st === null ? 1 : Math.min(1, Math.max(0.35, (st - 0.2) / 0.4));

export interface Called {
  scene: Scene;
  chose: string;
  guessed: string;
  p: number;
  hit: boolean;
}
/** The choices it was surest about and got wrong. */
export const surprises = (cs: Called[], n = 2): Called[] =>
  cs
    .filter((c) => !c.hit)
    .sort((a, b) => b.p - a.p)
    .slice(0, n);
/** What somebody's answers say about them, each weighed by how it was given and all of them by how steady they are. */
export const estimateFor = (cs: Choice[], self: SelfReport = {}, lang: Lang = 'en'): Estimate => {
  const w = weigh(cs, lang);
  const k = trust(steadiness(w));
  return estimate(
    w.map((c) => ({ ...c, weight: (c.weight ?? 1) * k })),
    self,
  );
};
