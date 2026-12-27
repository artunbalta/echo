import { PRICES } from '@forenod/api/prices.ts';

/**
 * WHAT A DESK COSTS AND WHAT IT HOLDS (C151), in one place: the landing, the pricing page, the settings and the server all read it
 * here. Only what is really built is written down as part of a plan.
 *
 * Free is a beginning and not a smaller Pro (C153): ten listenings, about a first week. By then the desk knows their people, says how they have
 * been and has opened a first envelope. What is told after that is kept, and read the day they move up.
 *
 * A credit is one listening: one page of a telling (about seven minutes of speech) read to its end, whatever that takes.
 */
export type DeskPlan = 'free' | 'pro' | 'company' | 'unlimited';
export type Gift = 'worlds' | 'enter' | 'roads' | 'asks' | 'apps';
export const DESK: Record<DeskPlan, { name: string; /** Cents a month; for a company, for each person. */ month: number; /** Listenings a month; none where nobody counts. */ credits: number | null; /** Given at the beginning, and not again. */ once?: true; worlds: number; has: readonly Gift[] }> = {
  free: { name: 'Ücretsiz', month: 0, credits: 10, once: true, worlds: 3, has: ['asks'] },
  pro: { name: 'Pro', month: PRICES.pro_month.amount, credits: 500, worlds: 20, has: ['worlds', 'enter', 'roads', 'asks', 'apps'] },
  company: { name: 'Şirket', month: 2500, credits: 500, worlds: 20, has: ['worlds', 'enter', 'roads', 'asks', 'apps'] },
  unlimited: { name: 'Sınırsız', month: 0, credits: null, worlds: 20, has: ['worlds', 'enter', 'roads', 'asks', 'apps'] },
};
/** Whether a company can be told of anywhere: only once there is one to open (C152). */
export const COMPANIES: boolean = true;
export const asPlan = (x: unknown): DeskPlan => (typeof x === 'string' && Object.hasOwn(DESK, x) ? (x as DeskPlan) : 'free');
export const gives = (plan: DeskPlan, gift: Gift): boolean => DESK[plan].has.includes(gift);
export const dollars = (cents: number): string => '$' + cents / 100;
/** What a page is told of whoever is signed in. */
export interface Me { id: string; name: string; mail: string; plan: DeskPlan; /** Listenings used this month. */ used: number; /** Whether there is a reader here at all. */ reader: boolean; asked: boolean; company: string | null }
