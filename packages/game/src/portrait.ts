import { AXES, PARAMS, type Param } from '@forenod/model';
import { byId } from './irt.ts';
import { REASONS, nameOf } from './reasons.ts';
import { alignment, rests, trait, weight, type Point } from './space.ts';
import type { Estimate, Lang, Situation, Text } from './types.ts';

/** “When time is short: first the other person, then a way back.” What somebody puts first is not one list, it is one for each situation. */
export interface Rule {
  id: string;
  when: string;
  first: string[];
}
/** The same question with one thing changed, and another answer to it. Nothing says more about what turns somebody. */
export interface Bend {
  id: string;
  title: string;
  when: string;
  was: string;
  now: string;
}
/** One direction the point has moved along, with the choices that moved it there. */
export interface Way {
  key: string;
  name: string;
  /** how far, 0 to 1 */ at: number;
  /** half the width of the doubt, on the same scale */ doubt: number;
  from: Named[];
}
export interface Portrait {
  /** in how many directions somebody is known by now. There is no last one. */ ways: number;
  choices: number;
  /** up to three short sentences, the surest first */ lines: string[];
  rules: Rule[];
  bends: Bend[];
  known: Way[];
}
const isScale = (k: string): k is Param => (PARAMS as readonly string[]).includes(k);
/** Laid on a scale that nothing ever quite reaches the end of. */
const lay = (m: number): number => Math.tanh(m / 1.35);
interface When {
  id: string;
  at: Partial<Situation>;
  en: string;
  tr: string;
  /** the same, said about them to somebody else */ they?: [en: string, tr: string];
}
/** In general, before any one situation. Told to an agent it says which of their ways gives in to which. */
const MOSTLY: When = {
  id: 'mostly',
  at: {},
  en: 'Mostly',
  tr: 'Çoğu zaman',
  they: ['When these pull apart', 'Bunlar çatışınca'],
};
const WHEN: When[] = [
  { id: 'rush', at: { time_pressure: 'high' }, en: 'When time is short', tr: 'Zaman darken' },
  { id: 'slow', at: { time_pressure: 'none' }, en: 'When there is time', tr: 'Vakit varken' },
  { id: 'seen', at: { observed: true }, en: 'With people watching', tr: 'Birileri bakarken' },
  { id: 'unseen', at: { observed: false }, en: 'When nobody sees it', tr: 'Kimse görmüyorken' },
  {
    id: 'oneway',
    at: { reversibility: 'irreversible' },
    en: 'When there is no way back',
    tr: 'Geri dönüşü yokken',
  },
  {
    id: 'undo',
    at: { reversibility: 'trivial' },
    en: 'When it is easily undone',
    tr: 'Kolayca geri alınıyorken',
  },
  { id: 'big', at: { stakes: 'high' }, en: 'When a lot hangs on it', tr: 'İşin ucu büyükse' },
  {
    id: 'theirs',
    at: { cost_bearer: 'other' },
    en: 'When somebody else pays for it',
    tr: 'Bedeli başkasınaysa',
  },
  {
    id: 'own',
    at: { cost_bearer: 'self' },
    en: 'When it costs only you',
    tr: 'Bedeli yalnız sanaysa',
    they: ['When it costs only them', 'Bedeli yalnız kendisineyse'],
  },
  {
    id: 'friend',
    at: { who: 'friend' },
    en: 'With a good friend',
    tr: 'Karşında iyi bir arkadaşın varken',
    they: ['With a good friend', 'Karşısında iyi bir arkadaşı varken'],
  },
  {
    id: 'boss',
    at: { who: 'boss' },
    en: 'With the one who pays you',
    tr: 'Karşında patronun varken',
    they: ['With the one who pays them', 'Karşısında patronu varken'],
  },
  { id: 'work', at: { place: 'work' }, en: 'At work', tr: 'İş yerinde' },
];
const said = (w: When, l: Lang, theirs: boolean): string => (theirs && w.they?.[l === 'tr' ? 1 : 0]) || w[l];
const KEYS = [...PARAMS, ...Object.keys(REASONS)] as string[];
/** What somebody's own agents have brought up, next to what is in the book. */
export const keysOf = (pt: Point): string[] => {
  const own = new Set<string>(KEYS);
  for (const x of pt.pushes)
    for (const o of x.item.options) for (const k of Object.keys(o.reasons ?? {})) own.add(k);
  return [...own];
};
/** A direction with a name for this end of it. The far end of a reason has none: not putting the sea first is nothing to say about anybody. */
export const named = (key: string, m: number): boolean => isScale(key) || m > 0;
/** Has any answer been given in a situation like this one? A rule about rush needs somebody to have been in one. */
const met = (pt: Point, at: Partial<Situation>): number =>
  pt.pushes.filter((x) => {
    const s = x.item.situation;
    return (
      s &&
      (Object.keys(at) as (keyof Situation)[]).every(
        (k) => s[k] === at[k] || (k === 'reversibility' && at[k] === 'irreversible' && s[k] === 'hard'),
      )
    );
  }).length;
const SURE = 0.5;
/** Do these two say much the same, or much the opposite? Then one of them is enough. */
const kin = (a: string, b: string): boolean => Math.abs(alignment(a, b)) > 0.4;
interface Put {
  key: string;
  up: boolean;
  /** how sure it is that this counts for them at all */ z: number;
}
/** What they put first, the surest first, and nothing twice under two names. */
function order(pt: Point, at?: Partial<Situation>): Put[] {
  const out: Put[] = [];
  const all = keysOf(pt)
    .map((key) => {
      const w = at ? weight(pt, key, at) : trait(pt, key);
      return { key, up: w.m > 0, z: Math.abs(w.m) / ('sd' in w ? w.sd : Math.sqrt(w.v)) };
    })
    .filter((x) => named(x.key, x.up ? 1 : -1))
    .sort((x, y) => y.z - x.z);
  for (const x of all) if (!out.some((o) => kin(o.key, x.key))) out.push(x);
  return out;
}
/** The same thing, at the same end of it. */
const same = (a: Put, b: Put): boolean => alignment(a.key, b.key) * (a.up === b.up ? 1 : -1) > 0.4;
/** By how much something has to come out ahead before a situation is said to turn somebody around. */
const TURNS = 0.12;
interface Found {
  w: When;
  first: Put[];
}
/** What comes first for them mostly, and then the situations in which something else does, the clearest first. */
function found(pt: Point, n: number): Found[] {
  if (!pt.pushes.length) return [];
  const sure = (x: Put): boolean => x.z > SURE;
  const usual = order(pt).filter(sure).slice(0, 3);
  // somebody may go one way here and the other way there, so that nothing can be said about them in general
  const [most] = usual;
  const others = WHEN.flatMap((w) => {
    if (met(pt, w.at) < 2) return [];
    const all = order(pt, w.at);
    const [top] = all;
    if (!top || !sure(top) || (most && same(top, most))) return [];
    const still = most && all.find((x) => x.key === most.key && x.up === most.up);
    const by = top.z - (still?.z ?? 0);
    return by > TURNS ? [{ w, first: all.filter(sure).slice(0, 3), by }] : [];
  }).sort((a, b) => b.by - a.by);
  const out: Found[] = most ? [{ w: MOSTLY, first: usual }] : [];
  for (const { w, first } of others)
    if (out.length < n && !out.some((o) => same(o.first[0]!, first[0]!))) out.push({ w, first });
  return out;
}
export const rules = (e: Estimate, l: Lang, n = 3, theirs = false): Rule[] =>
  found(e.point, n).map(({ w, first }) => ({
    id: w.id,
    when: said(w, l, theirs),
    first: first.map((x) => nameOf(x.key, x.up, l, theirs)),
  }));
/** Where one thing changed and they went another way, the latest first. */
export function bends(e: Estimate, l: Lang, n = 3, theirs = false): Bend[] {
  const { pushes } = e.point;
  const out: Bend[] = [];
  for (let i = pushes.length - 1; i >= 0 && out.length < n; i--) {
    const [base, kind] = pushes[i]!.item.id.split('~');
    const w = kind && WHEN.find((x) => x.id === kind);
    if (!w || out.some((x) => x.id === pushes[i]!.item.id)) continue;
    const j = pushes.findLastIndex((x, at) => at < i && x.item.id === base);
    const was = j < 0 ? null : shown(e.point, j, l),
      now = shown(e.point, i, l);
    if (was && now && was.chose !== now.chose)
      out.push({
        id: pushes[i]!.item.id,
        title: now.title,
        when: said(w, l, theirs),
        was: was.chose,
        now: now.chose,
      });
  }
  return out;
}
/**
 * Every direction there is something to say about, the surest first. The list has no end: it grows with every choice and every
 * new reason. One that leans on another and rests on the same choices would say the same thing twice, so it is left out.
 */
export function known(e: Estimate, l: Lang, theirs = false): Way[] {
  const pt = e.point;
  const r = (x: number): number => Math.round(x * 1000) / 1000;
  const out: (Way & { on: number[] })[] = [];
  const all = keysOf(pt)
    .map((key) => ({ key, ...trait(pt, key) }))
    .map((x) => ({ ...x, z: Math.abs(x.m) / Math.sqrt(x.v) }))
    .filter((x) => x.z > 0.3 && x.v < 0.97 && named(x.key, x.m))
    .sort((a, b) => b.z - a.z);
  for (const { key, m, v } of all) {
    const way = Math.sign(m);
    const all = rests(pt, key)
      .map((x) => ({ push: x.push, by: x.by * way }))
      .sort((a, b) => b.by - a.by);
    // what hardly weighed in next to the rest is no source
    const on = all.filter((x) => x.by > Math.max(0.03, 0.2 * all[0]!.by)).map((x) => x.push);
    if (out.some((o) => kin(o.key.slice(0, -1), key) && on.slice(0, 3).every((x) => o.on.includes(x))))
      continue;
    const s = Math.sqrt(v);
    out.push({
      key: `${key}${m > 0 ? '+' : '-'}`,
      name: nameOf(key, m > 0, l, theirs),
      at: r(Math.abs(lay(m))),
      doubt: r((lay(Math.abs(m) + s) - lay(Math.abs(m) - s)) / 2),
      from: on
        .flatMap((x) => shown(pt, x, l) ?? [])
        // the same story with one thing changed is still the same story
        .filter((x, i, a) => a.findIndex((y) => y.title === x.title && (!x.own || y.chose === x.chose)) === i)
        .slice(0, 3),
      on,
    });
  }
  return out.map(({ on: _, ...x }) => x);
}
/** An answer by name: the scene it was given to and what was chosen there, or a line they wrote themselves. */
export interface Named {
  title: string;
  chose: string;
  /** in their own words */ own?: true;
}
export const shown = (pt: Point, i: number, l: Lang): Named | null => {
  const { item, option } = pt.pushes[i]!;
  const s = byId.get(item.id);
  if (s) {
    const o = s.options.find((y) => y.id === option);
    return o ? { title: s.title[l], chose: o.label[l] } : null;
  }
  if (item.name && item.id.startsWith('said.'))
    return { title: l === 'tr' ? 'Kendi sözün' : 'In your own words', chose: `“${item.name}”`, own: true };
  const told = item.names?.[l];
  if (told) return { title: told.title, chose: told.ways[item.options.findIndex((y) => y.id === option)]! };
  const chose = item.options.find((y) => y.id === option)?.words;
  return item.name && chose ? { title: item.name, chose } : null;
};
/** What it would say first: how somebody is with people comes before how they work, because that is what one recognises oneself in. */
export function lines(e: Estimate, l: Lang, n = 3): string[] {
  const all = PARAMS.map((p) => ({ p, z: Math.abs(e.traits[p].m) / Math.sqrt(e.traits[p].v) }))
    .filter((x) => x.z > 0.45)
    .map((x) => ({ ...x, z: x.z * (AXES[x.p].group === 'work' ? 0.6 : 1) }))
    .sort((a, b) => b.z - a.z);
  return all.slice(0, n).map(({ p }) => AXES[p].you[e.traits[p].m > 0 ? 'hi' : 'lo'][l === 'tr' ? 1 : 0]);
}
export function portrait(e: Estimate, l: Lang): Portrait {
  const all = known(e, l);
  return {
    ways: all.length,
    choices: e.point.pushes.filter((x) => !x.item.id.startsWith('said.')).length,
    lines: lines(e, l),
    rules: rules(e, l),
    bends: bends(e, l),
    known: all,
  };
}
/** One line of what an agent is told. The key says what it is about, so that somebody can change or remove it for good. */
export interface Told extends Text {
  key: string;
}
/**
 * What an agent is told about them: how they are when it is fairly sure, which of it gives in to which, where a situation
 * turns that around, and the questions on which one changed thing changed their mind.
 */
export function brief(e: Estimate, n = 8): Told[] {
  const traits = PARAMS.map((p) => ({ p, z: Math.abs(e.traits[p].m) / Math.sqrt(e.traits[p].v) }))
    .filter((x) => x.z > 0.55)
    .sort((a, b) => b.z - a.z)
    .slice(0, Math.max(3, n - 3))
    .map(({ p }): Told => {
      const up = e.traits[p].m > 0;
      const [en, tr] = AXES[p].agent[up ? 'hi' : 'lo'];
      return { key: `g:${p}${up ? '+' : '-'}`, en, tr };
    });
  const then = found(e.point, 3).flatMap(({ w, first: [a, b] }): Told[] => {
    if (!b) return [];
    const name = (x: Put, l: Lang): string => nameOf(x.key, x.up, l, true);
    return [
      {
        key: `g:when:${w.id}`,
        en: `${said(w, 'en', true)}: first ${name(a!, 'en')}, then ${name(b, 'en')}.`,
        tr: `${said(w, 'tr', true)}: önce ${name(a!, 'tr')}, sonra ${name(b, 'tr')}.`,
      },
    ];
  });
  const tr = bends(e, 'tr', 2, true);
  const other = bends(e, 'en', 2, true).map((x, i): Told => ({
    key: `g:turn:${x.id}`,
    en: `In “${x.title}” they chose: ${bare(x.was)}. ${x.when}: ${bare(x.now)}.`,
    tr: `“${tr[i]!.title}” sorusunda şunu seçti: ${bare(tr[i]!.was)}. ${tr[i]!.when}: ${bare(tr[i]!.now)}.`,
  }));
  const usual = (x: Told): boolean => x.key === `g:when:${MOSTLY.id}`;
  return [...traits, ...then.filter(usual), ...other, ...then.filter((x) => !usual(x))].slice(0, n);
}
/** Without the full stop it may end in, so that a sentence can be built round it. */
const bare = (x: string): string => x.replace(/[.。](”?)$/, '$1');
/** What became clearer between two estimates, the most first. */
export function cleared(before: Estimate, after: Estimate, l: Lang, n = 3): string[] {
  return keysOf(after.point)
    .map((key) => {
      const a = trait(before.point, key),
        b = trait(after.point, key);
      return { key, m: b.m, by: Math.log(a.v / b.v) };
    })
    .filter((x) => x.by > 0.04 && named(x.key, x.m))
    .sort((a, b) => b.by - a.by)
    .slice(0, n)
    .map((x) => (isScale(x.key) ? AXES[x.key].about[l === 'tr' ? 1 : 0] : nameOf(x.key, true, l)));
}
