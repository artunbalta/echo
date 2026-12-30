import 'server-only';
import { deskTillFor, type DeskPaid, type DeskTill, type DeskTongue } from '@forenod/api/desk.ts';
import type { Back, Person } from './back';
import { draft } from '../legal';
import { BUY, DESK, type Buy } from './plans';

/** WHO HAS PAID (C154). What Stripe says of somebody is kept beside their plan, and asked again once a day, or when what was paid for is over. */
export type Paid = DeskPaid & { /** When Stripe was last asked. */ seen: number };
const DAY = 86_400_000;
const key = () => process.env.STRIPE_SECRET_KEY ?? '';
/** A trial key takes no money, so on the live site it sells nothing: anybody could have Pro there with Stripe's trial card. */
export const sells = (k = key(), production = process.env.NODE_ENV === 'production', /** Nobody's name and address on the site: nothing is sold there (C189). */ nobody = draft()) => (/^(sk|rk)_live_\w/.test(k) && !(production && nobody)) || (!production && /^(sk|rk)_test_\w/.test(k));
export const till = (): DeskTill => deskTillFor(key(), { pro: DESK.pro.month, ultra: DESK.ultra.month });
const bought = (p: Person) => (BUY as readonly string[]).includes(p.plan);

/** What they fall back to: the company they are in has its own plan for them. */
const without = (p: Person) => (!bought(p) ? {} : { plan: p.company ? ('company' as const) : ('free' as const) });
export async function granted(db: Back, p: Person, now: DeskPaid, at = Date.now()): Promise<Person> {
  const { plan, sub, customer, until, ending, late } = now;
  return (await db.change(p.id, { paid: { plan, sub, customer, until, ending, late, seen: at }, till: null, asked: false, ...(p.plan === 'free' || bought(p) ? { plan } : {}) })) ?? p;
}
/** A person as they stand today. Stripe not answering takes nothing from anybody for three days. */
export async function current(db: Back, p: Person, at = Date.now(), by?: DeskTill, /** Whatever was heard today: they have just been on Stripe's page. */ again = false): Promise<Person> {
  const { paid } = p;
  if (!paid || (!by && !key()) || (!again && paid.seen > at - DAY && paid.until > at)) return p;
  try {
    const now = await (by ?? till()).paid(paid.sub);
    if (now) return await granted(db, p, now, at);
  } catch {
    if (paid.until + 3 * DAY > at) return p; // it is asked again at the next request
  }
  // The customer is kept: whoever comes back to Pro finds their bills and their card.
  return (await db.change(p.id, { paid: null, was: paid.customer, ...without(p) })) ?? p;
}
/** Paid, and the page closed before it came back to us: found the next time they open their desk. */
export async function arrived(db: Back, p: Person, at = Date.now(), by?: DeskTill): Promise<Person> {
  if (!p.till || (!by && !key())) return p;
  try {
    const x = await (by ?? till()).came(p.till);
    if (x && 'url' in x) return p;
    return x?.sold.who === p.id ? await granted(db, p, x.sold, at) : ((await db.change(p.id, { till: null })) ?? p);
  } catch {
    return p;
  }
}
/** The page to pay on: the one that is open already, if there is one, so that nobody pays twice. Or, where they had paid, themselves with what they bought. */
export async function toPay(db: Back, p: Person, plan: Buy, app: string, by: DeskTill = till(), lang: DeskTongue = 'en', /** From the question at the door (C191). */ door = false): Promise<{ url: string } | { person: Person }> {
  // Whoever has one of the two goes over to the other on Stripe's page, which says what it costs today.
  if (p.paid) return { url: await by.manage({ customer: p.paid.customer, sub: p.paid.sub, to: plan, app, lang }) };
  const was = p.till ? await by.came(p.till) : null;
  if (was && 'sold' in was && was.sold.who === p.id) return { person: await granted(db, p, was.sold) };
  if (was && 'url' in was) {
    if (was.plan === plan && was.lang === lang) return { url: was.url };
    await by.end({ session: p.till! });
  }
  const now = await by.open({ plan, who: p.id, mail: p.mail, customer: p.was ?? undefined, app, lang, door });
  if (!(await db.change(p.id, { till: now.id }))) throw Error('till not kept');
  return { url: now.url };
}
