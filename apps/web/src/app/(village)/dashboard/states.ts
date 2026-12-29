/**
 * How somebody is, week by week, in each of their worlds (C181): how they feel, how they stand for money, how they sleep, and the hours a week
 * that are theirs. What happens moves them, and they move what happens after it. Nobody is asked how they are: what they said is where they
 * start, and where they said nothing every world takes its own.
 *
 * Three of them are kept in steps of one: how far people lie from one another. What a thing does to them, and how much more often a thing happens
 * to somebody who is low or short of money, is counted in 8,984 real lives, each against their own other years, and held on the half it was
 * not learnt from (`research/yasayan`). Where a number is from elsewhere or is ours it says so. Hours are a sum that has to come out.
 */
import type { Ground } from './hinges';
import { EUROPEAN, type Base, type SOURCES, type Who } from './rates';

export const FEELS = ['mood', 'money', 'sleep'] as const;
export type Feel = (typeof FEELS)[number];
/** What it does in the first three months, in the three after them, and in the rest of the year. */
type Does = Partial<Record<Feel, readonly [number, number, number]>> & { base: Base; src: keyof typeof SOURCES };
const lost = { mood: [-0.086, -0.06, -0.044], money: [-0.136, -0.165, -0.097], sleep: [0.119, 0.048, 0] } as const, apart = { mood: [-0.27, -0.21, -0.161], money: [-0.088, -0.1, -0.107] } as const, study = { money: [-0.059, -0.104, -0.045], sleep: [-0.05, -0.114, -0.083] } as const;
/** What each thing does to them. What is not here was looked for and not found, or nobody has looked: moving house and city, leaving a job, a tool that changes. */
export const DOES: Record<string, Does> = {
  cikarildi: { ...lost, base: 'olcum', src: 'nlsy' }, kapandi: { ...lost, base: 'odunc', src: 'nlsy' }, ayrilik: { ...apart, base: 'olcum', src: 'nlsy' }, okul: { ...study, base: 'olcum', src: 'nlsy' }, degisti: { mood: [0.02, 0, 0], base: 'olcum', src: 'nlsy' },
  sevgili: { mood: [0.16, 0.08, 0.06], base: 'odunc', src: 'nlsy' }, darlik: { mood: [-0.35, -0.38, -0.41], money: [-1, -1, -0.8], base: 'odunc', src: 'hilda2' }, ferah: { mood: [0.13, 0.12, 0.1], money: [0.8, 0.8, 0.7], base: 'odunc', src: 'hilda2' }, hastane: { mood: [-0.14, -0.15, -0.17], base: 'odunc', src: 'hilda2' }, aile: { mood: [-0.03, -0.02, -0.02], base: 'odunc', src: 'hilda2' }, kart: { mood: [-0.05, -0.05, -0.05], money: [-0.03, 0, 0], base: 'odunc', src: 'hilda2' }, hirsiz: { mood: [-0.05, -0.05, -0.05], money: [-0.04, 0, 0], base: 'odunc', src: 'hilda2' }, terfi: { mood: [0.05, 0.05, 0], money: [0.1, 0.1, 0.1], base: 'odunc', src: 'hilda2' },
  tukenme: { mood: [-0.4, -0.35, -0.25], base: 'tahmin', src: 'biz' }, kaza: { mood: [-0.07, -0.03, 0], base: 'tahmin', src: 'biz' }, deprem: { mood: [-0.15, -0.08, -0.04], sleep: [-0.15, -0.05, 0], base: 'tahmin', src: 'biz' }, grip: { mood: [-0.05, 0, 0], base: 'tahmin', src: 'biz' }, masraf: { mood: [-0.04, 0, 0], money: [-0.15, -0.05, 0], base: 'tahmin', src: 'biz' }, kirgin: { mood: [-0.1, -0.03, 0], base: 'tahmin', src: 'biz' }, uzak: { mood: [-0.04, -0.02, 0], base: 'tahmin', src: 'biz' }, yeni: { mood: [0.05, 0.03, 0.02], base: 'tahmin', src: 'biz' }, eski: { mood: [0.05, 0.02, 0], base: 'tahmin', src: 'biz' }, rakip: { mood: [-0.03, 0, 0], money: [-0.05, -0.05, -0.05], base: 'tahmin', src: 'biz' },
  // What only comes when it was told of; `soz` is anything of theirs that went well or badly, by how much it would mean to them.
  soz: { mood: [1, 0.3, 0], base: 'tahmin', src: 'biz' },
  birlikte: { mood: [0.16, 0.05, 0.05], sleep: [0.134, 0.101, 0.074], money: [0.063, 0.08, 0.1], base: 'olcum', src: 'nlsy' }, cocuk: { mood: [0.053, 0.02, 0], sleep: [-0.26, -0.235, -0.098], money: [0.066, 0.069, 0], base: 'olcum', src: 'nlsy' }, okulbitti: { sleep: [0.145, 0.05, 0], money: [-0.03, -0.059, 0], base: 'olcum', src: 'nlsy' },
};
/** Without work for as long as it lasts, for whoever let go of it themselves: the same people stood so much lower in the year before they found any. */
export const IDLE = -0.144;
/** What kind of thing an open end of theirs is, as whoever read it said. */
export const SORTS = ['tasinma', 'isdegisme', 'isegirme', 'isbirakma', 'iskurma', 'okulabaslama', 'okulbitirme', 'birlikte', 'evlilik', 'cocuk', 'ayrilma', 'basvuru', 'teslim', 'aliskanlik'] as const;
export type Sort = (typeof SORTS)[number];
/** What it does to them once it has happened, by the row above. Marrying whoever one lives with already does nothing that could be counted, and nor does moving. */
export const LIKE: Partial<Record<Sort, string>> = { isdegisme: 'degisti', okulabaslama: 'okul', okulbitirme: 'okulbitti', birlikte: 'birlikte', cocuk: 'cocuk', ayrilma: 'ayrilik', tasinma: '', evlilik: '', isegirme: '', isbirakma: '' };

const STEP = new Map<string, (Float64Array | null)[]>();
/** The same, week by week. */
export function steps(id: string): (Float64Array | null)[] {
  let s = STEP.get(id); if (s) return s; const d = DOES[id]; s = FEELS.map((f) => (d?.[f] ? Float64Array.from({ length: 106 }, (_, t) => (t > 78 ? 0 : d[f]![t < 13 ? 0 : t < 26 ? 1 : 2])) : null)); STEP.set(id, s); return s;
}
/** A good or a bad time that nobody can say the reason of, and how it hangs on: what people's answers do from one asking to the next, less what is only of the asking. */
export const SWAY = 0.3, STAYS = 0.6;

// ── what it does to what happens next ─────────────────────────────────────────────────
/** So many times as often for each step up: between one person and another, and for the same person against their own usual. Mood and money were held at once. What could not be told from nothing is not here. */
export const PUSH: Record<string, Partial<Record<Feel, readonly [number, number]>>> = {
  ayrilik: { mood: [0.782, 0.752], money: [0.801, 0.732] }, cikarildi: { mood: [0.87, 0.939], money: [0.813, 0.904] }, kapandi: { mood: [0.87, 0.939], money: [0.813, 0.904] }, birakti: { money: [0.857, 0.822] }, degisti: { mood: [0.934, 1], money: [0.859, 0.813] }, buldu: { mood: [1.134, 1.044], money: [0.917, 0.95] }, sevgili: { money: [1.076, 1.111] }, sehir: { mood: [0.941, 1] }, okul: { sleep: [0.929, 0.974] },
};
/** Whoever has burnt out leaves or changes their work so much more often in the half year after. */
export const SPENT = 1.5;
/** How far people lie apart in what lasts, and how mood goes with money. */
export const APART = 0.75, BOTH = 0.31;
/** Where they start: said to be low or well, or not said. In steps, and how sure. */
export const startOf = (said?: -1 | 0 | 1): readonly [number, number] => (said === undefined ? [0, APART] : [said * 0.75, 0.5]);

// ── hours ─────────────────────────────────────────────────────────────────────────────
/** What is left of a week for oneself, friends and sport, by how the days go: the time-use surveys of Europe and the USA. */
const FREE = { is: 28, okul: 34, ikisi: 20, bos: 48 } as const, home = (l: Who['land']) => (l === 'TR' ? 2 : EUROPEAN(l) ? 3 : 0);
/** Half of an hour that is worked more is taken from it, the other half from sleep and the house. */
export function free(g: Ground, w: Who, works: boolean, studies: boolean): number {
  const at = works && studies ? 'ikisi' : works ? 'is' : studies ? 'okul' : 'bos'; let h: number = FREE[at] + home(w.land) - (w.kids ? CHILD : 0); if ((works || studies) && works === w.works && studies === w.studies) { if (g.hours) h -= (g.hours - (at === 'okul' ? 35 : 40)) / 2; if (g.road) h -= (g.road / 6 - 4) / 2; } return Math.min(60, Math.max(LEAST, h));
}
/** So few hours of one's own, and something new that needs some does not find them. */
export const FULL = 8, /** Nobody is left with less. */ LEAST = 4, /** What a child takes of them. */ CHILD = 8;
export const NIGHT = 6.8, NIGHTS = 1.36;
