import { PRICES } from '@forenod/api/prices.ts';

/**
 * WHAT A DESK COSTS AND WHAT IT HOLDS (C151), in one place: the landing, the pricing page, the settings and the server all read it
 * here. Only what is really built is written down as part of a plan.
 *
 * Free is a beginning and not a smaller Pro (C153): ten listenings, about a first week. By then the desk knows their people, says how they have
 * been and has opened a first envelope. What is told after that is kept, and read the day they move up.
 *
 * A credit is one listening: up to three and a half minutes of speech (`LISTEN` letters) read to its end, whatever that takes. What it costs
 * goes by how much was said, so what is taken does too: the longest a person can say in a month on Pro still costs less than they pay (C154).
 */
export const LISTEN = 3250;
export type DeskPlan = 'free' | 'pro' | 'ultra' | 'company' | 'unlimited';
/** The hours a letter of the morning can come at (C190). */
export const HOURS = [6, 7, 8, 9, 10] as const;
/** What somebody can buy for themselves. */
export const BUY = ['pro', 'ultra'] as const;
export type Buy = (typeof BUY)[number];
/** The plan an address names (`/start?plan=pro`): one of the two to buy, the free one, or none of them. */
export const chosen = (x: unknown): Buy | 'free' | null => (x === 'free' ? x : (BUY.find((b) => b === x) ?? null));
/**
 * Whether somebody is asked how they want to begin (C191): once, on the way in, and only where there is something to choose. Not whoever chose already,
 * not whoever a company called, and not where nothing can be bought.
 */
export const asksPlan = (me: { plan: DeskPlan; sells: boolean }, chose: Buy | 'free' | null, called: boolean): boolean => me.sells && me.plan === 'free' && chose !== 'free' && !called;
export type Gift = 'worlds' | 'enter' | 'roads' | 'asks' | 'apps';
export const DESK: Record<DeskPlan, { name: string; /** Cents a month; for a company, for each person. */ month: number; /** Listenings a month; none where nobody counts. */ credits: number | null; /** Given at the beginning, and not again. */ once?: true; worlds: number; has: readonly Gift[] }> = {
  free: { name: 'Ücretsiz', month: 0, credits: 10, once: true, worlds: 3, has: ['asks'] },
  pro: { name: 'Pro', month: PRICES.pro_month.amount, credits: 500, worlds: 20, has: ['worlds', 'enter', 'roads', 'asks', 'apps'] },
  ultra: { name: 'Ultra', month: 4900, credits: 5000, worlds: 20, has: ['worlds', 'enter', 'roads', 'asks', 'apps'] },
  company: { name: 'Şirket', month: 2500, credits: 500, worlds: 20, has: ['worlds', 'enter', 'roads', 'asks', 'apps'] },
  unlimited: { name: 'Sınırsız', month: 0, credits: null, worlds: 20, has: ['worlds', 'enter', 'roads', 'asks', 'apps'] },
};
/** Whether a company can be told of anywhere: only once there is one to open (C152). */
export const COMPANIES: boolean = true;
export const asPlan = (x: unknown): DeskPlan => (typeof x === 'string' && Object.hasOwn(DESK, x) ? (x as DeskPlan) : 'free');
export const gives = (plan: DeskPlan, gift: Gift): boolean => DESK[plan].has.includes(gift);
export const dollars = (cents: number): string => '$' + cents / 100;
/** The day the month's listenings are new again. */
export const renews = (locale: string, now = new Date()): string => new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
/** How much is left to them, in a hundred: nothing used is all of it, something used never is, and the last one is never nothing. None where nobody counts. */
export const share = (m: Pick<Me, 'plan' | 'used'>): number | null => {
  const { credits } = DESK[m.plan];
  if (credits === null) return null;
  const left = Math.max(0, credits - m.used);
  return left === credits ? 100 : left === 0 ? 0 : Math.min(99, Math.max(1, Math.round((left / credits) * 100)));
};
/** “%68’i”: the ending goes by how the number is said. */
export const partOf = (n: number): string => '%' + n + '’' + (n === 0 || n === 100 ? (n ? 'ü' : 'ı') : n % 10 ? ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][n % 10] : ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][n / 10]);
/** What a page is told of whoever is signed in. */
export interface Me { id: string; name: string; mail: string; plan: DeskPlan; /** Listenings used this month. */ used: number; /** Whether there is a reader here at all. */ reader: boolean; /** And a listener better than the browser (C168). */ ear?: boolean; asked: boolean; /** Whether they said yes to what is most their own being kept and read (C189). */ yes: boolean; /** The hour of the letter of the morning, or 0; and whether there is a post to send it by (C190). */ morning: number; letters: boolean; /** The address of their calendar, where it is on. */ feed: string; company: string | null; /** Whether Pro can be bought here now. */ sells: boolean; /** What they pay for themselves. */ paid: { until: number; ending: boolean; late: boolean } | null; /** Dollars reading cost this month, theirs and everybody's: told only to the account nobody counts, which is the founder's. */ spent?: { mine: number; all: number } }
