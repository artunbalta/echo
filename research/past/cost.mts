/**
 * What one person costs in a month (C148). `npx tsx research/past/cost.mts`. The tokens are those the reader really used on the long
 * exam; the prices were read from the sellers' own pages on 2026-12-27. Nothing here has been billed: the cloud model has not yet been
 * put through the exam, and what its own way of counting makes of Turkish is taken as half as much again.
 */
const READ = { letters: 5774, fresh: 8806, kept: 55781, wrote: 4062 }; // two tellings, all asks together
/** The calendar and what became of it, on thirty diary pages (C149). */
const BOOK = { letters: 21018, fresh: 19648, kept: 39522, wrote: 2708 };
const LETTERS_A_MINUTE = 900, MORE = 1.5, DAYS = 30, PRICE = 15;
const MODELS: Record<string, { in: number; kept: number; out: number }> = { 'Claude Haiku 5.5': { in: 0.1, kept: 0.01, out: 0.5 }, 'Claude Sonnet 5.6': { in: 2, kept: 0.1, out: 10 }, 'Claude Opus 5.6': { in: 4, kept: 0.2, out: 20 } };
/** Dollars a minute of speech: OpenAI gpt-4o-mini-transcribe; Deepgram Nova-3 is 0.0052; the browser's own is nothing. */
const HEARD = 0.003;
/** Stripe, a foreign card with conversion: 3.15% + 2% + 20p. The dearest case. */
const PAID = PRICE * 0.0515 + 0.27, HOSTED = 0.3;
/** Talking with the desk, writing a scene: twenty answers a day of 4,000 tokens read and 300 written. */
const TALK = 20 * DAYS;
export function month(minutes: number, model: string, caching = false) {
  const m = MODELS[model], of = (r: typeof READ) => { const per = (n: number) => (n / r.letters) * LETTERS_A_MINUTE * minutes * DAYS * MORE; return (per(r.fresh) * m.in + per(r.kept) * (caching ? m.kept : m.in) + per(r.wrote) * m.out) / 1e6; }, read = of(READ), book = of(BOOK), talk = (TALK * (4000 * m.in + 300 * m.out)) / 1e6, heard = minutes * DAYS * HEARD;
  return { read, book, talk, heard, paid: PAID, hosted: HOSTED, all: read + book + talk + heard + PAID + HOSTED };
}
if (process.argv[1]?.endsWith('cost.mts')) for (const model of Object.keys(MODELS)) for (const minutes of [5, 15, 30]) { const c = month(minutes, model); console.log(`${model}, ${minutes} min every day: ` + Object.entries(c).map(([k, v]) => `${k} $${v.toFixed(2)}`).join(', ') + ` | with caching $${month(minutes, model, true).all.toFixed(2)}`); }
