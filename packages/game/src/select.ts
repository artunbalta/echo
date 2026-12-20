import { GROUPS, PARAMS, type Param } from '@forenod/model';
import { familyOf } from '@forenod/taxonomy';
import { SCENES } from './scenes.gen.ts';
import { byId, gain } from './irt.ts';
import type { Choice, Estimate, Scene } from './types.ts';

/** A crossing is the first evening; the ferry of the day and five more whenever one likes; and the days at work, where the agent has answered first. */
export type Sitting = 'onboarding' | 'daily' | 'more' | 'turn';
/** Who somebody is with people and in front of something new comes first; how they want work done for them comes along the way. */
export const CORE: Param[] = ['P11', 'P12', 'P13', 'P14', 'P15'];
export const ONBOARDING = { min: 12, max: 16, ways: 5 } as const;
/** How many questions in a sitting that somebody chose to start themselves. */
export const MORE = 5;
const RETEST = 14 * 86_400_000;
const FERRY = SCENES.filter((s) => !s.deck);
const WORK = SCENES.filter((s) => s.deck === 'work');
/** The four stops of the crossing, in the order of the clock. */
export const STOPS = FERRY.filter((s) => s.time).sort((a, b) => a.time!.localeCompare(b.time!));
const LAST = STOPS.at(-1)!;
/** How many choices come before each of them. The last one comes when there is enough to start from. */
const PLACE = [0, 4, 8];
/** Enough to start from: twelve choices at least and sixteen at most, fewer when somebody is already known in several directions. */
const enough = (n: number, e: Estimate): boolean =>
  n >= ONBOARDING.max || (n >= ONBOARDING.min && e.point.ways >= ONBOARDING.ways);
const lately = (s: Scene, past: Choice[], now: number): boolean =>
  past.some((c) => c.scene === s.id && now - c.ts < RETEST);
/** The crossing ends on the far shore. Somebody who was there lately crosses again without the stops, and is done when there is enough. */
export const onboardingDone = (o: {
  est: Estimate;
  session: Choice[];
  past: Choice[];
  now: number;
}): boolean =>
  o.session.length >= ONBOARDING.max ||
  o.session.some((c) => c.scene === LAST.id) ||
  (lately(LAST, o.past, o.now) && enough(o.session.length, o.est));

/** What is worth knowing next. Any answer says something; these are the scales that count for more. */
export function wanted(kind: Sitting, e: Estimate, near: string[] = []): Partial<Record<Param, number>> {
  const w: Partial<Record<Param, number>> = {};
  for (const p of PARAMS) w[p] = (CORE.includes(p) ? 1 : 0.5) * e.traits[p].v;
  if (kind === 'onboarding') for (const p of ['P1', 'P2', 'P4'] as const) w[p] = 0.8;
  const LINK: Record<string, Param[]> = {
    edit: ['P5', 'P4', 'P1'],
    share: ['P5', 'P7', 'P9', 'P2'],
    git: ['P2', 'P5'],
    check: ['P4'],
    run: ['P1', 'P4'],
    install: ['P2', 'P10'],
    read: ['P1'],
    web: ['P1'],
    tools: ['P1', 'P9'],
  };
  for (const t of near) for (const p of LINK[familyOf(t)] ?? []) w[p] = (w[p] ?? 0) + 0.6;
  return w;
}
const groupOf = new Map(GROUPS.flatMap((g) => g.of.map((p) => [p, g.id] as const)));
const SHARE = new Map(GROUPS.map((g) => [g.id, g.id === 'people' ? 0.45 : g.id === 'choosing' ? 0.3 : 0.25]));
/** How far each side of somebody is behind what an evening should give it. */
const behind = (session: Choice[]): string[] => {
  const n = new Map(GROUPS.map((g) => [g.id as string, 0]));
  for (const c of session) {
    const g = groupOf.get(byId.get(c.scene)?.parameter as Param);
    if (g) n.set(g, n.get(g)! + 1);
  }
  const left = [...n].map(([g, k]) => ({ g, by: SHARE.get(g as never)! * (session.length + 1) - k }));
  const top = Math.max(...left.map((x) => x.by));
  return left.filter((x) => x.by > 0 && x.by >= top - 0.5).map((x) => x.g);
};
/** When the same question may come once more with one thing changed: after these many answers, and never twice running. */
const TURNS: Record<Sitting, number[]> = { onboarding: [3, 7], daily: [], more: [2, 4], turn: [2, 4] };
function turnOf(o: {
  kind: Sitting;
  est: Estimate;
  session: Choice[];
  past: Choice[];
  now: number;
}): Scene | null {
  const s = byId.get(o.session.at(-1)?.scene ?? '');
  if (!s?.twists || s.twist || !TURNS[o.kind].includes(o.session.length)) return null;
  const want = wanted(o.kind, o.est);
  const list = s.twists
    .map((by) => byId.get(`${s.id}~${by}`)!)
    .filter((x) => !lately(x, o.past, o.now))
    .map((x) => ({ x, g: gain(x, o.est, want) }))
    .sort((a, b) => b.g - a.g);
  return list[0]?.x ?? null;
}
/**
 * The next stop of the crossing when it is time for one; now and then the last question again with one thing changed; and otherwise the
 * most telling scene that the rules allow: no family twice running, one clearly moral scene a session, never the same story close together.
 */
export function nextScene(o: {
  kind: Sitting;
  est: Estimate;
  session: Choice[];
  past: Choice[];
  now: number;
  near?: string[];
  pick?: () => number;
}): Scene | null {
  const { session, past } = o;
  const first = o.kind === 'onboarding';
  if (first) {
    const n = session.length;
    const stop = enough(n + 1, o.est) ? LAST : STOPS[PLACE.indexOf(n)];
    if (stop && !lately(stop, past, o.now) && !session.some((c) => c.scene === stop.id)) return stop;
  }
  const turn = turnOf(o);
  if (turn) return turn;
  const seen = new Map<string, number>();
  for (const c of [...past, ...session]) {
    const id = c.scene.split('~')[0]!;
    seen.set(id, Math.max(seen.get(id) ?? 0, c.ts));
  }
  const want = wanted(o.kind, o.est, o.near);
  const last = byId.get(session.at(-1)?.scene ?? '');
  // the one moral scene of a first crossing is a stop: the rain
  const moral = first || session.some((c) => byId.get(c.scene)?.moral);
  const close = new Set(session.slice(-3).map((c) => byId.get(c.scene)?.story));
  const plates = new Set(session.slice(-2).map((c) => byId.get(c.scene)?.plate));
  const deck = o.kind === 'turn' ? WORK : FERRY;
  const allowed = (s: Scene, again: boolean): boolean =>
    (seen.has(s.id) ? again && o.now - seen.get(s.id)! >= RETEST : true) &&
    !session.some((c) => c.scene === s.id) &&
    (o.kind === 'turn' || s.family !== last?.family) &&
    !(moral && s.moral) &&
    !(first && s.time) &&
    !close.has(s.story) &&
    !plates.has(s.plate);
  let pool = deck.filter((s) => allowed(s, false));
  if (first) {
    const sides = behind(session);
    const even = pool.filter((s) => sides.includes(groupOf.get(s.parameter)!));
    if (even.length) pool = even;
  }
  // nothing new left: the turns nobody has asked about yet, then what was asked long enough ago
  if (!pool.length) {
    const had = new Set([...past, ...session].map((c) => c.scene));
    pool = deck
      .filter((s) => !session.some((c) => c.scene.split('~')[0] === s.id))
      .flatMap((s) => (s.twists ?? []).map((by) => byId.get(`${s.id}~${by}`)!))
      .filter((s) => !had.has(s.id) && !close.has(s.story) && !plates.has(s.plate) && !(moral && s.moral));
  }
  if (!pool.length) pool = deck.filter((s) => allowed(s, true));
  if (!pool.length) return null;
  // Among the near-best, take one at random, so that two people sitting side by side do not get the same evening.
  const scored = pool.map((s) => ({ s, g: gain(s, o.est, want) })).sort((a, b) => b.g - a.g);
  const best = scored.filter((x) => x.g >= scored[0]!.g * 0.88).slice(0, 4);
  return best[Math.floor((o.pick ?? Math.random)() * best.length)]!.s;
}
