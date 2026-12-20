/**
 * The privacy notice and the terms are a draft until a lawyer has read them and the company exists.
 * When both are done: fill in `company` and `address`, change the date, and set `draft` to false. The pages then stop saying so.
 */
export const LEGAL = { draft: true, date: '2026-12-20', company: 'Forenod', address: '' };
export const legalDay = (lang: 'en' | 'tr'): string =>
  new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${LEGAL.date}T12:00:00Z`));
