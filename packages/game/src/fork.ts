import { AXES, PARAMS, evidenceOf, type Param } from '@forenod/model';
import { byId, forecast } from './irt.ts';
import { keyOf, nameOf } from './reasons.ts';
import { loudest, parts } from './space.ts';
import type { Estimate, Item, Lang, Situation } from './types.ts';

/**
 * A fork in somebody's own project, as their agent describes it: two to four ways on, and what speaks for and against each, in the
 * agent's own words. Some of those words are scales, some are in the book of reasons, and the rest open directions of their own. The
 * ferry and the project then lie in one space, and what was learnt on the one can be read on the other.
 */
export interface Fork {
  title: string;
  text: string;
  options: {
    label: string;
    for?: string[];
    against?: string[];
    /** -1 to 1 on the plain-named scales, when an agent wants to be exact */ scales?: Record<
      string,
      number | undefined
    >;
  }[];
  situation?: Partial<Situation>;
}
export const WAYS = 'abcd';
const HALF = 0.5;
const isScale = (k: string): k is Param => (PARAMS as readonly string[]).includes(k);
/** Nobody has counted how people split on this one, so every way on starts out equally likely and only the person tells them apart. */
export function itemOf(id: string, f: Fork): Item {
  const n = f.options.length;
  return {
    id,
    name: f.title,
    situation: { place: 'work', ...f.situation },
    words: `${f.title} ${f.text}`,
    options: f.options.map((o, i) => {
      const evidence = evidenceOf(o.scales ?? {});
      const reasons: Record<string, number> = {};
      for (const [list, sign] of [
        [o.for, 1],
        [o.against, -1],
      ] as const)
        for (const w of list ?? []) {
          const k = keyOf(w);
          if (isScale(k)) evidence[k] ??= sign * 0.7;
          else if (k) reasons[k] = sign * HALF;
        }
      return { id: WAYS[i]!, evidence, reasons, words: o.label };
    }),
    expected: Object.fromEntries(f.options.map((_, i) => [WAYS[i]!, 1 / n])),
    calibration: null,
  };
}
export interface Because {
  /** the reason that spoke the loudest */ key: string;
  /** for it, or against it */ up: boolean;
  /** the earlier choice that carries most of it */ from?: string;
  option?: string;
}
export interface Acted {
  option: string;
  p: number;
  probs: Record<string, number>;
  baseline: number;
  because: Because | null;
}
/** What this person would do here, how sure that is, and which of their own choices it rests on. */
export function act(s: Item, e: Estimate): Acted {
  const f = forecast(s, e);
  return { ...f, because: why(s, f.option, e) };
}
/** Not a story told afterwards: the guess is a sum over reasons and over earlier choices, and these are its two largest parts. */
export function why(s: Item, option: string, e: Estimate): Because | null {
  const top = loudest(e.point, s, option)[0];
  if (!top || top.by < 0.06) return null;
  const own = s.options.find((o) => o.id === option)!;
  const rest = s.options.filter((o) => o.id !== option);
  const load = (o: Item['options'][number]): number =>
    (isScale(top.key) ? o.evidence[top.key] : o.reasons?.[top.key]) ?? 0;
  const up = load(own) - rest.reduce((a, o) => a + load(o), 0) / Math.max(1, rest.length) > 0;
  const from = parts(e.point, s, option)
    .filter((x) => x.by > 0.04 && !e.point.pushes[x.push]!.item.id.startsWith('said.'))
    .sort((a, b) => b.by - a.by)[0];
  const push = from && e.point.pushes[from.push];
  return { key: top.key, up, ...(push ? { from: push.item.id, option: push.option } : {}) };
}
/** Said to the person: “You help. On the ferry, “Ninety steps”: Take the other end.” A fork of their own project is named by whoever knows its title. */
export function becauseText(
  b: Because | null,
  l: Lang,
  titled: (id: string, option: string) => { title: string; chose: string } | undefined = () => undefined,
): { line: string; title?: string; chose?: string } | null {
  if (!b) return null;
  const s = b.from ? byId.get(b.from) : undefined;
  const o = s?.options.find((x) => x.id === b.option);
  const at =
    s && o ? { title: s.title[l], chose: o.label[l] } : b.from ? titled(b.from, b.option!) : undefined;
  const line = isScale(b.key)
    ? AXES[b.key].you[b.up ? 'hi' : 'lo'][l === 'tr' ? 1 : 0]
    : l === 'tr'
      ? `${b.up ? 'Öne koyduğun' : 'Geri planda tuttuğun'}: ${nameOf(b.key, true, l)}.`
      : `What you put ${b.up ? 'first' : 'last'}: ${nameOf(b.key, true, l)}.`;
  return { line, ...(at ?? {}) };
}
/** The same reason for an agent: about them and not to them, and without the answer it came from. Those stay between them and the game. */
export const becauseTold = (b: Because, l: Lang): string =>
  isScale(b.key)
    ? AXES[b.key].agent[b.up ? 'hi' : 'lo'][l === 'tr' ? 1 : 0]
    : l === 'tr'
      ? `${b.up ? 'Öne koyduğu' : 'Geri planda tuttuğu'}: ${nameOf(b.key, true, l, true)}.`
      : `What they put ${b.up ? 'first' : 'last'}: ${nameOf(b.key, true, l, true)}.`;
/** A short form that can be sealed together with the guess and read again later. */
export const packBecause = (b: Because | null): string | undefined =>
  b
    ? [
        `${encodeURIComponent(b.key)}${b.up ? '+' : '-'}`,
        b.from && `${encodeURIComponent(b.from)}:${b.option}`,
      ]
        .filter(Boolean)
        .join(' ')
    : undefined;
export function openBecause(s: string | undefined): Because | null {
  const m = /^(\S{1,400})([+-])(?: (\S{1,200}):([a-d1-5]|ask|tell|do))?$/.exec(s ?? '');
  if (!m) return null;
  try {
    return {
      key: decodeURIComponent(m[1]!),
      up: m[2] === '+',
      ...(m[3] ? { from: decodeURIComponent(m[3]), option: m[4] } : {}),
    };
  } catch {
    return null;
  }
}
