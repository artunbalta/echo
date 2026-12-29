/**
 * How often such a thing comes to pass for people who say of themselves that it will (C181), where somebody counted it. Half of how likely an
 * open end is held comes from here, the other half from whoever read what they told, and the two are put together here and never by the reader:
 * a model that is told the number leans on it wrongly (`_local/research/yasayan`, note 5). Where nobody has counted a thing there is no row,
 * and then the reader stands alone.
 */
import type { Ground } from './hinges';
import { curve, finds, landOf, LONG, type Who } from './rates';
import type { Sort } from './states';
import { either } from './tongue';

/** `step`: what they have done for it so far, 0 nothing, 1 something, 2 its day, its money or the other's word is certain. `set`: whether somebody else set its day. */
export type Says = { sort: Sort; step: 0 | 1 | 2; set?: boolean; /** Months until it is to be known. */ months: number };
export const COUNTED = {
  soz: either('NLSY97, 11,000 answers from people guessing their own year', 'NLSY97, kendi yılını tahmin eden 11.000 cevap'), bul: either('People looking for work, in their own country: Eurostat, national labour force surveys, NLSY97', 'İş arayanlar, kendi ülkesinde: Eurostat, ulusal işgücü anketleri, NLSY97'), gun: either('Buehler et al. 1994, 2010', 'Buehler ve ark. 1994, 2010'),
} as const;
export type Base = { p: number; src: keyof typeof COUNTED };
/** Of a hundred who gave it half to four in five, and of a hundred who gave it nearly all: so many did it within the year (`research/yasayan`, both halves). */
const SAID: Partial<Record<Sort, readonly [number, number]>> = { evlilik: [0.064, 0.339], tasinma: [0.171, 0.376], cocuk: [0.238, 0.238], okulabaslama: [0.14, 0.14] };
export function baseOf(s: Says, g: Ground): Base | undefined {
  // By a day of their own two in five are done with something, by a day that others set four in five.
  if (s.sort === 'teslim' || s.sort === 'okulbitirme') return { p: s.set ? 0.8 : 0.4, src: 'gun' };
  if (s.step === 2) return undefined; const said = SAID[s.sort]; if (said) return { p: said[s.step], src: 'soz' };
  if (s.sort !== 'isegirme' || g.works) return undefined;
  const who: Who = { age: g.age ?? 28, woman: g.woman === undefined ? 0.5 : Number(g.woman), works: false, own: false, studies: !!g.studies, love: g.love ?? '', pair: g.pair, married: !!g.married, kids: g.kids, near: 2, land: landOf(g.land ?? ''), abroad: false, screen: false };
  let none = 1; for (let m = 0; m < Math.max(1, Math.min(12, s.months)); m++) none *= 1 - (!who.studies && who.land !== 'US' ? finds(who, m) : curve('bul', { who, works: false, own: false, studies: who.studies, love: who.love, month: 5, job: 5 + m, school: 18, couple: 30, moved: LONG, left: LONG, hired: LONG, switched: LONG, let: LONG, slump: false }));
  return { p: 1 - none, src: 'bul' };
}
const cut = (p: number) => Math.min(0.97, Math.max(0.03, p)), logit = (p: number) => Math.log(cut(p) / (1 - cut(p)));
/** Half of one and half of the other, in what they add to the odds. */
export const mixed = (read: number, base: number) => cut(1 / (1 + Math.exp(-(logit(read) + logit(base)) / 2)));
