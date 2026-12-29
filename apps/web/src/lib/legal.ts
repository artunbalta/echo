/**
 * Whose Forenod is (C189). A person trading under that name says who they are and where a letter reaches them: wherever something is sold to a
 * consumer in the UK that has to stand on the site. Both are in the host's settings and not in here, because this repository is public and an address
 * can change. As long as one of them is missing the two pages say that they are a draft, and nothing is sold on the live site (`lib/desk/paid.ts`).
 */
const said = (k: string) => (process.env[k] ?? '').replace(/\s+/g, ' ').trim();
export const owner = () => ({ name: said('LEGAL_NAME'), address: said('LEGAL_ADDRESS') });
export const draft = (o = owner()): boolean => !o.name || !o.address;
/** The day the words of the two pages last changed. */
const DATE = '2026-12-29';
export const legalDay = (lang: 'en' | 'tr'): string =>
  new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${DATE}T12:00:00Z`));
