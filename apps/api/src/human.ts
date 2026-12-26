import Stripe from 'stripe';

/**
 * What a game of "Who's human?" sells (docs/DECISIONS.md C140): an evening, once, or a team's month. Whoever opens the game
 * pays, with no account: Stripe's till, then a pass that the site signs and the buyer keeps. Nothing of it is written down
 * here. Who bought what is Stripe's to know, and it is asked again when a team's month is over.
 */
export type HumanKind = 'evening' | 'team';
export interface HumanSold {
  id: string;
  kind: HumanKind;
  /** ms */
  from: number;
  exp: number;
  /** a team's subscription */
  sub?: string;
}
const HOUR = 3_600_000;
/** A game streamed to a browser: for a while, and for as long as it is paid for (docs.stripe.com/tax/tax-codes). */
const TAX: Record<HumanKind, string> = { evening: 'txcd_10201003', team: 'txcd_10201004' };
/** A month that is being renewed is not over the minute it ends. */
const OVER = 24 * HOUR;

/**
 * Whether anything is sold here. A key alone sells nothing: the same key serves Forenod's own plans, and these open by
 * their own word (`ECHO_HUMAN_SALES=1`). With no key, on somebody's own computer, a pass is handed over for practice.
 */
export function humanSales(
  e: Record<string, string | undefined>,
  local: boolean,
): 'open' | 'practice' | 'closed' {
  if (e.STRIPE_SECRET_KEY) return e.ECHO_HUMAN_SALES === '1' ? 'open' : 'closed';
  return local ? 'practice' : 'closed';
}

export function humanTill(s: Stripe) {
  const until = (x: Stripe.Subscription): number | null => {
    if (!['active', 'trialing', 'past_due'].includes(x.status)) return null;
    return (x.items.data[0]?.current_period_end ?? 0) * 1000 + OVER;
  };
  return {
    /** Stripe's page to pay on. */
    async sell(o: {
      kind: HumanKind;
      cents: number;
      name: string;
      hours: number;
      app: string;
      lang: 'en' | 'tr';
    }): Promise<string> {
      const metadata = { what: 'human', kind: o.kind, hours: String(o.hours) };
      const team = o.kind === 'team';
      const x = await s.checkout.sessions.create({
        mode: team ? 'subscription' : 'payment',
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: o.cents,
              product_data: { name: o.name, tax_code: TAX[o.kind] },
              ...(team ? { recurring: { interval: 'month' } } : {}),
            },
          },
        ],
        locale: o.lang,
        metadata,
        ...(team ? { subscription_data: { metadata } } : {}),
        success_url: `${o.app}/api/human/paid?session={CHECKOUT_SESSION_ID}`,
        cancel_url: `${o.app}/human#passes`,
        managed_payments: { enabled: true },
      } as Stripe.Checkout.SessionCreateParams);
      if (!x.url) throw new Error('no_url');
      return x.url;
    },
    /** What a till that was paid at sold, or null: not one of these, or not paid. The same answer whenever it is asked. */
    async sold(session: string): Promise<HumanSold | null> {
      const x = await s.checkout.sessions.retrieve(session, { expand: ['subscription'] });
      const kind = x.metadata?.kind;
      if (x.metadata?.what !== 'human' || (kind !== 'evening' && kind !== 'team')) return null;
      if (x.status !== 'complete' || x.payment_status === 'unpaid') return null;
      const from = x.created * 1000;
      if (kind === 'evening') return { id: x.id, kind, from, exp: from + Number(x.metadata.hours) * HOUR };
      const sub = x.subscription as Stripe.Subscription | null,
        exp = sub && until(sub);
      return exp ? { id: x.id, kind, from, exp, sub: sub.id } : null;
    },
    /** Until when a team is paid for now, or null when it is not. */
    async paidTill(sub: string): Promise<number | null> {
      return until(await s.subscriptions.retrieve(sub));
    },
    /** Stripe's page for the card, the bills and ending it. */
    async manage(sub: string, app: string): Promise<string> {
      const x = await s.subscriptions.retrieve(sub);
      const customer = typeof x.customer === 'string' ? x.customer : x.customer.id;
      return (await s.billingPortal.sessions.create({ customer, return_url: `${app}/human` })).url;
    },
  };
}
let made: { key: string; till: ReturnType<typeof humanTill> } | null = null;
export function tillFor(key: string) {
  if (made?.key !== key)
    made = {
      key,
      till: humanTill(new Stripe(key, { apiVersion: '2026-12-16.endive' as any, maxNetworkRetries: 2 })),
    };
  return made.till;
}
