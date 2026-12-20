import type { PriceId } from '@forenod/api/prices.ts';
import type { Lang } from './say';

/** What `/billing` says about a team to whoever runs it. */
export interface TeamSize {
  people: number;
  /** invitations still out */ coming: number;
  size: number | null;
  over: number;
  next: PriceId | null;
  credit: number;
  trial: boolean;
}
export const usd = (cents: number, lang: Lang): string => {
  const n = (cents / 100).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US');
  return lang === 'tr' ? `${n} $` : `$${n}`;
};
