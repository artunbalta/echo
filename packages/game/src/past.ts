import { ASKED, besides, forkOf, teaches } from '@forenod/taxonomy/reviews.ts';
import { itemOf } from './fork.ts';
import type { Choice, Item, Lang } from './types.ts';

/**
 * Somebody's own past reviews, as choices the point can learn from. The server works the point out with this, and so does the free test on
 * somebody's own computer (pretest.ts): were they to differ, the test would say nothing about the product.
 *
 * One remark says two things. Once it came to that, which way they went: asked for it, or let it go. And what it came to at all, next to
 * something else reviewers in general ask for. Most of what tells two reviewers apart is in the second.
 */
export interface PastRow {
  id: string;
  /** a digest of where it came from */ key: string;
  kind: string;
  way: 'a' | 'b';
  at: string;
}
/** What one of them is worth next to a scene. About one in three is read wrongly (docs/MODEL.md). */
const WORTH = 0.5;
const AT: Item['situation'] = { cost_bearer: 'both', observed: true, can_ask: true, reversibility: 'easy' };
const langs: Lang[] = ['en', 'tr'];

/** A remark somebody once made, as the fork it was. A remark is mostly an ask, so how people in general split is where it starts from. */
export function wayItem(id: string, kind: string): Item | null {
  const [en, tr] = langs.map((l) => forkOf(kind, l));
  if (!en || !tr) return null;
  return {
    ...itemOf(id, {
      ...en,
      situation: { ...AT, ...(en.heavy ? { reversibility: 'hard', stakes: 'high' } : {}) },
    }),
    expected: { a: en.often, b: 1 - en.often },
    names: {
      en: { title: en.title, ways: en.options.map((o) => o.label) },
      tr: { title: tr.title, ways: tr.options.map((o) => o.label) },
    },
  };
}
const TITLE: Record<Lang, string> = {
  en: 'What to ask for on a change',
  tr: 'Bir değişiklikte ne istemeli',
};
const made = new Map<string, Item>();
/**
 * Two things a reviewer could ask for on a change. One of them is what somebody did ask for, and the other is something reviewers in general
 * ask for, drawn as often as they do. So whoever asks for what everybody asks for stays where people in general are, and nothing has to be
 * taken off for how common a thing is. Two kinds make one question, whichever of them was asked for.
 *
 * It does not quite start out even. The other one is never the same as theirs, so of two kinds the commoner is a little more likely to be
 * the one that was asked for: by Bayes' rule as (1 - p of the rarer) to (1 - p of the commoner).
 */
export function askItem(one: string, two: string): Item | null {
  const [a, b] = one < two ? [one, two] : [two, one];
  const id = `ask.${a}.${b}`;
  const had = made.get(id);
  if (had) return had;
  const of = langs.map((l) => [forkOf(a, l), forkOf(b, l)]);
  if (a === b || of.some((x) => !x[0] || !x[1])) return null;
  const asks = of.map((x) => x.map((f) => f!.options[0]!));
  const [x, y] = [a, b].map((k) => 1 / (1 - (ASKED[k as keyof typeof ASKED] ?? 0))) as [number, number];
  const item: Item = {
    ...itemOf(id, { title: TITLE.en, text: '', options: asks[0]!, situation: AT }),
    expected: { a: x / (x + y), b: y / (x + y) },
    names: {
      en: { title: TITLE.en, ways: asks[0]!.map((o) => o.label) },
      tr: { title: TITLE.tr, ways: asks[1]!.map((o) => o.label) },
    },
  };
  made.set(id, item);
  return item;
}
/** Which of the two it was. */
export const askWay = (asked: string, other: string): 'a' | 'b' => (asked < other ? 'a' : 'b');
/** Which kind somebody asked for, out of the name of such a question and their answer. */
export const askOf = (id: string, option: string): string | undefined =>
  id.startsWith('ask.') ? id.split('.')[option === 'a' ? 1 : 2] : undefined;
/** Everything the past says, in no order yet. `read` is how many remarks it came from. */
export function choicesOf(rows: PastRow[]): { choices: Choice[]; read: number } {
  const { ways, asks } = teaches(rows);
  const from = new Set<PastRow>();
  const one = (r: PastRow, option: string, item: Item | null): Choice[] => {
    if (!item) return [];
    from.add(r);
    return [{ scene: item.id, option, item, ts: Date.parse(r.at), weight: WORTH }];
  };
  const choices = [
    ...ways.flatMap((r) => one(r, r.way, wayItem(r.id, r.kind))),
    ...asks.flatMap((r) => {
      const other = besides(r.key, r.kind);
      return one(r, askWay(r.kind, other), askItem(r.kind, other));
    }),
  ];
  return { choices, read: from.size };
}
