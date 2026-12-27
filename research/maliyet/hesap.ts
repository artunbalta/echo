/**
 * WHAT A PAYER LEAVES (stage 6 of the founder's guide). Two accounts that are kept apart: `guide` is section 9.8 of the guide worked out again, with its
 * own example prices, so that the arithmetic can be trusted; `ours` is the plans as they are sold, with what was measured and what is only
 * assumed standing in different places.
 */
import { DESK } from '../../apps/web/src/lib/desk/plans';
import { microsOf, type Use } from '../../apps/web/src/lib/desk/spent';

// ─── The guide's own example ─────────────────────────────────────────────────────────────────
const NANO = [0.2, 1.25], MINI = [0.75, 4.5];
export const UNIT = ([[NANO, 4000, 600], [NANO, 2000, 400], [MINI, 4000, 900], [MINI, 2500, 500], [NANO, 1600, 250]] as [number[], number, number][]).map(([r, i, o]) => (i * r[0] + o * r[1]) / 1e6);
export const llm = (mix: number[]) => mix.reduce((s, n, i) => s + n * UNIT[i], 0);
export const PLANS = { Personal: { price: 12.99, ops: 0.38, seats: 1, mix: [1, 45, 12, 20, 30] }, Pro: { price: 24.99, ops: 0.65, seats: 1, mix: [1, 100, 45, 70, 60] }, Team: { price: 39, ops: 1.25, seats: 5, mix: [1, 120, 70, 100, 100] } } as const;
export const TRIAL = llm([1, 9, 2, 3, 0]) * 1.15;
export function guide(plan: keyof typeof PLANS, o: { annual?: boolean; rate?: number; ops?: number; searches?: number } = {}) {
  const p = PLANS[plan], months = o.annual ? 12 : 1, revenue = (p.price * (o.annual ? 10 : 1)) / months, fee = revenue * 0.03 + 0.3 / (months * p.seats), model = llm([...p.mix]) * 1.15 * (o.rate ?? 1), cost = model + fee + p.ops * (o.ops ?? 1) + (o.searches ?? 0) * 0.008;
  return { revenue, model, fee, cost, margin: (1 - cost / revenue) * 100 };
}
export function portfolio(n: number, o: { trials?: number; extra?: number; price?: number } = {}) {
  const r = o.price ?? 12.99, cost = llm([...PLANS.Personal.mix]) * 1.15 + 0.38 + r * 0.03 + 0.3 + (45 + 0.45 * NANO[0] + 0.075 * NANO[1]) / n + (TRIAL + (o.extra ?? 0)) * (o.trials ?? 5);
  return { cost, margin: (1 - cost / r) * 100 };
}

// ─── Ours ────────────────────────────────────────────────────────────────────────────────────
/** MEASURED: invented people, the live reader, its own bill, 27 December 2026. One telling each. */
export const MEASURED: { name: string; minutes: number; credits: number; use: Use }[] = [
  { name: 'sıradan bir gün, kısa', minutes: 0.9, credits: 1, use: { fresh: 4064, wrote: 16431, kept: 1225, out: 4528 } },
  { name: 'sıradan bir gün, uzun', minutes: 1.7, credits: 1, use: { fresh: 4922, wrote: 8793, kept: 8640, out: 5128 } },
  { name: 'hayat hikâyesi', minutes: 3.2, credits: 1, use: { fresh: 19902, wrote: 12490, kept: 57160, out: 16649 } },
  { name: 'en yoğun anlatış', minutes: 6.4, credits: 2, use: { fresh: 39560, wrote: 39232, kept: 131388, out: 37389 } },
];
export const perCredit = (m: (typeof MEASURED)[number]) => microsOf(m.use) / 1e6 / m.credits;
export const DAY = perCredit(MEASURED[0]), DENSE = perCredit(MEASURED[3]);
/** PUBLISHED by Stripe for an account in the UK, read on 27 December 2026: what it takes of the whole amount, tax and all. 20p is taken as 27 cents. */
export const FEES = { near: 0.015 + 0.035 + 0.007, far: 0.0315 + 0.02 + 0.035 + 0.007, each: 0.27 };
/** ASSUMED, by nobody measured: the tax inside the price, what the month costs whether anybody comes or not, how many come to try for one who pays, and how much is told. */
export const ASSUMED = { tax: 0.2, fixed: 45, tries: 5, usual: 30 };
export type Case = { plan: 'pro' | 'ultra'; tellings: number; each?: number; card?: 'near' | 'far' };
/** One payer, one month. The margin is of what is left once the tax is paid, as the guide counts it. */
export function ours({ plan, tellings, each = DAY, card = 'far' }: Case) {
  const paid = DESK[plan].month / 100, revenue = paid / (1 + ASSUMED.tax), fee = paid * FEES[card] + FEES.each, reading = tellings * each, left = revenue - fee - reading;
  return { paid, revenue, fee, reading, left, margin: (left / revenue) * 100, ofPrice: (reading / paid) * 100 };
}
/** So many on Pro, with whoever came to try and did not stay, and what the month costs anyway. */
export function month(payers: number, o: Partial<Case> & { tries?: number; fixed?: number } = {}) {
  const one = ours({ plan: 'pro', tellings: ASSUMED.usual, ...o }), free = (o.tries ?? ASSUMED.tries) * DESK.free.credits! * DAY, left = payers * (one.left - free) - (o.fixed ?? ASSUMED.fixed);
  return { left, margin: (left / (payers * one.revenue)) * 100 };
}
export const first = (ok: (n: number) => boolean, most = 100_000) => { for (let n = 1; n <= most; n++) if (ok(n)) return n; return null; };
