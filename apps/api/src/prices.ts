/**
 * What things cost, in one place with no other code in it, so that a page can read it in the browser too.
 *
 * Pro is for one person. A team takes a size, and the price is for the whole team: it does not go up with each person who comes. When more
 * people are in than the size is for, nobody is cut off; whoever runs the team is told by how many, and what the next size costs.
 *
 * The trial is paid once and ends by itself. What was paid for it comes off the first month a team goes on with, and only off that one:
 * on the smallest size that month is free, and the last ten dollars are not carried over.
 */
export interface Price {
  name: string;
  /** in cents, before tax */ amount: number;
  every: 'month' | 'year' | 'once';
  /** for how many people, when it is a team's */ size?: number;
}
export const PRICES = {
  pro_month: { name: 'Pro', amount: 1500, every: 'month' },
  pro_year: { name: 'Pro', amount: 14400, every: 'year' },
  founding: { name: 'Pro, founding member', amount: 900, every: 'month' },
  team_10: { name: 'Team, up to 10 people', amount: 49000, every: 'month', size: 10 },
  team_25: { name: 'Team, up to 25 people', amount: 99000, every: 'month', size: 25 },
  team_75: { name: 'Company, up to 75 people', amount: 250000, every: 'month', size: 75 },
  team_trial: { name: 'Team, 30 days to try it', amount: 50000, every: 'once', size: 25 },
} as const satisfies Record<string, Price>;
export type PriceId = keyof typeof PRICES;

/** What a team can take and go on with, the smallest first. */
export const SIZES = (['team_10', 'team_25', 'team_75'] as const).map((price) => ({
  price,
  size: PRICES[price].size as number,
  amount: PRICES[price].amount as number,
}));
export type SizeId = (typeof SIZES)[number]['price'];
export const TRIAL = {
  price: 'team_trial',
  size: PRICES.team_trial.size as number,
  amount: PRICES.team_trial.amount as number,
  days: 30,
} as const;
/** More people than this, and somebody has to write to us first. */
export const MOST = SIZES.at(-1)!.size;
/** How many people a team can be before it has taken any size. */
export const UNPAID = 3;

export const isTeam = (p: string): p is SizeId | 'team_trial' => p.startsWith('team_');
/** The smallest size that holds so many people, or nothing when none does. */
export const fits = (people: number): (typeof SIZES)[number] | null =>
  SIZES.find((s) => s.size >= people) ?? null;
/** What a team pays in its first month after a trial. */
export const firstMonth = (p: SizeId, credit: number = TRIAL.amount): number =>
  Math.max(0, PRICES[p].amount - credit);
