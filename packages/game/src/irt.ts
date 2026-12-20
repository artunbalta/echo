import { PARAMS, type Param, type Traits } from '@forenod/model';
import { SCENES, TWISTS } from './scenes.gen.ts';
import { chances, crowd, locate, tells, trait, type Point, type Push } from './space.ts';
import type { Choice, Estimate, Item, Lang, Option, Scene, SelfReport, Situation } from './types.ts';

/** From answers to a point and back: what an answer is, where it leaves somebody, and what they would pick next. */
let general: ReturnType<typeof crowd> | null = null;
/** Where people in general stand on a reason in a situation, read off how they are expected to split on every scene there is. */
export const people = (key: string, s: Partial<Situation>): number =>
  (general ??= crowd(SCENES.map(itemFor)))(key, s);
/** `trunk.evening~friend`: the same story and the same answers with one thing changed, and a split moved by as much as people in general would move. */
function twisted(s: Scene, by: string): Scene | undefined {
  const w = TWISTS[by];
  if (!w || !s.twists?.includes(by)) return;
  const situation = { ...s.situation, ...w.at };
  const friend = w.at.who === 'friend';
  const options = s.options.map((o) => {
    if (!friend || !o.reasons?.stranger) return o;
    const { stranger, ...rest } = o.reasons;
    return { ...o, reasons: { ...rest, friend: (rest.friend ?? 0) + stranger! } };
  });
  const pull = (o: Option, at: Situation): number =>
    [...Object.entries(o.evidence), ...Object.entries(o.reasons ?? {})].reduce(
      (a, [k, v]) => a + v! * people(k, at),
      0,
    );
  const u = options.map(
    (o, i) => s.expected[o.id]! * Math.exp(pull(o, situation) - pull(s.options[i]!, s.situation)),
  );
  const t = u.reduce((a, b) => a + b, 0);
  const { pair: _, time: __, twists: ___, ...rest } = s;
  return {
    ...rest,
    id: `${s.id}~${by}`,
    twist: { of: s.id, by },
    situation,
    text: { en: w.en, tr: w.tr },
    options,
    expected: Object.fromEntries(options.map((o, i) => [o.id, Math.round((1e4 * u[i]!) / t) / 1e4])),
    calibration: null,
  };
}
/** Every scene by its name, and the turns a scene can take by theirs. */
class Scenes extends Map<string, Scene> {
  private turned = new Map<string, Scene | undefined>();
  override get(id: string): Scene | undefined {
    const s = super.get(id);
    const i = s ? -1 : id.indexOf('~');
    if (i < 0) return s;
    if (!this.turned.has(id)) {
      const of = super.get(id.slice(0, i));
      const x = of && twisted(of, id.slice(i + 1));
      if (!x) return;
      this.turned.set(id, x);
    }
    return this.turned.get(id);
  }
  override has(id: string): boolean {
    return !!this.get(id);
  }
}
export const byId: ReadonlyMap<string, Scene> = new Scenes(SCENES.map((s) => [s.id, s]));
const asItem = new WeakMap<Scene, Item>();
/** A scene without its pictures: the situation, and what speaks for each answer. */
export function itemFor(s: Scene): Item {
  let x = asItem.get(s);
  if (!x) {
    x = {
      id: s.id,
      story: s.story,
      situation: s.deck === 'work' ? { ...s.situation, place: 'work' } : s.situation,
      words: `${s.title.en} ${s.text.en}`,
      options: s.options.map((o) => ({
        id: o.id,
        evidence: o.evidence,
        reasons: o.reasons,
        words: o.label.en,
      })),
      expected: s.expected,
      calibration: s.calibration,
    };
    asItem.set(s, x);
  }
  return x;
}
/** What a choice was about, whether it was one of ours or came from somewhere else. */
export const itemOfChoice = (c: Choice): Item | undefined => {
  const s = byId.get(c.scene);
  return c.item ?? (s && itemFor(s));
};
const even = (ids: string[]): Record<string, number> =>
  Object.fromEntries(ids.map((i) => [i, 1 / ids.length]));
const said = (id: string, options: Item['options']): Item => ({
  id,
  options,
  expected: even(options.map((o) => o.id)),
});
const five = (id: string, at: (x: number) => Partial<Record<Param, number>>): Item =>
  said(
    id,
    [1, 2, 3, 4, 5].map((n) => ({ id: String(n), evidence: at((n - 3) / 2) })),
  );
/** The three questions at the end of onboarding: what somebody says of themselves is one more answer, and a lighter one. */
const SAID: Record<keyof SelfReport, Item> = {
  q1: said('said.q1', [
    { id: 'ask', evidence: { P1: 0.9, P3: 0.9 } },
    { id: 'tell', evidence: { P1: -0.2 } },
    { id: 'do', evidence: { P1: -0.9, P3: -0.9 } },
  ]),
  q2: five('said.q2', (x) => ({ P1: 0.8 * x, P2: -0.4 * x })),
  q3: five('said.q3', (x) => ({ P1: -x })),
};
export function pushesOf(choices: Choice[], self: SelfReport = {}): Push[] {
  const t = choices.reduce((a, c) => Math.max(a, c.ts), 0);
  return [
    ...(Object.keys(SAID) as (keyof SelfReport)[])
      .filter((k) => self[k])
      .map((k) => ({ item: SAID[k], option: String(self[k]), ts: t, weight: 0.7 })),
    ...choices.flatMap((c) => {
      const item = itemOfChoice(c);
      return item ? [{ item, option: c.option, ts: c.ts, weight: c.weight ?? 1 }] : [];
    }),
  ];
}
const r4 = (x: number): number => Math.round(x * 1e4) / 1e4;
/** The fifteen scales, read off a point. */
export const traitsOf = (point: Point): Required<Traits> =>
  Object.fromEntries(
    PARAMS.map((p) => {
      const { m, v } = trait(point, p);
      return [p, { m: r4(m), v: r4(v) }];
    }),
  ) as Required<Traits>;
/** Where these answers leave somebody. Worked out afresh from every answer, so it can always be recomputed from the record. */
export function estimate(choices: Choice[], self: SelfReport = {}): Estimate {
  const point = locate(pushesOf(choices, self));
  return { point, traits: traitsOf(point) };
}
/** What this person will choose, averaged over what is still unknown about them. */
export function forecast(
  s: Item | Scene,
  e: Estimate,
): { option: string; p: number; probs: Record<string, number>; baseline: number } {
  const item = 'plate' in s ? itemFor(s) : s;
  const p = chances(e.point, item);
  const i = p.indexOf(Math.max(...p));
  const split = item.calibration?.split ?? item.expected;
  const ids = item.options.map((o) => o.id);
  return {
    option: ids[i]!,
    p: r4(p[i]!),
    probs: Object.fromEntries(ids.map((o, j) => [o, r4(p[j]!)])),
    baseline: split[ids[i]!]!,
  };
}
/** How much the answer to this would tell about them, in nats. What it tells about the scales asked for counts for more. */
export const gain = (s: Scene, e: Estimate, want: Partial<Record<Param, number>>): number =>
  tells(e.point, itemFor(s), want);
export const say = (t: { en: string; tr: string }, l: Lang): string => t[l];
