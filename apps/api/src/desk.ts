import Stripe from 'stripe';

/**
 * Pro and Ultra for a desk of one's own (docs/DECISIONS.md C154), as Stripe has it. Stripe is the seller: it works out the tax, sends the receipt and
 * gives money back. Nothing is told to us; it is asked, when somebody comes back from its page and once a day after that. So there is one
 * key to set and nothing else, and what a desk may do never hangs on a message that did not come.
 */
/** What can be bought, and what it costs in cents. */
export type DeskBuy = 'pro' | 'ultra';
export type DeskPrices = Record<DeskBuy, number>;
/** The language of the desk they come from; Stripe's pages are opened in it (C188). */
export type DeskTongue = 'en' | 'tr';
export interface DeskPaid {
  plan: DeskBuy;
  sub: string;
  customer: string;
  /** ms: to the end of what is paid for */ until: number;
  /** It ends then, by their own press. */ ending: boolean;
  /** The last bill could not be taken from the card; Stripe tries it again for a while. */ late: boolean;
}
export interface DeskSold extends DeskPaid {
  /** Whose desk it was bought for. */ who: string;
}
const WHAT = 'masa',
  PLANS: Record<DeskBuy, string> = { pro: 'Forenod Pro', ultra: 'Forenod Ultra' },
  product = (p: DeskBuy) => `forenod_masa_${p}`;
const idOf = (x: string | { id: string } | null | undefined): string => (typeof x === 'string' ? x : (x?.id ?? ''));
const none = (e: any): null => {
  if (e?.code !== 'resource_missing') throw e;
  return null;
};

export function deskTill(s: Stripe, cents: DeskPrices) {
  const stands = (x: Stripe.Subscription): DeskPaid | null =>
    ['active', 'trialing', 'past_due'].includes(x.status)
      ? {
          plan: idOf(x.items.data[0]?.price.product) === product('ultra') ? 'ultra' : 'pro',
          sub: x.id,
          customer: idOf(x.customer),
          until: (x.items.data[0]?.current_period_end ?? 0) * 1000,
          ending: !!x.cancel_at_period_end || x.cancel_at != null,
          late: x.status === 'past_due',
        }
      : null;
  /** The price as it is written in our own table; a new one is made the first time it is asked for, and again when the table changes. */
  const make = async (plan: DeskBuy): Promise<string> => {
    const look = `${product(plan)}_month`,
      have = (await s.prices.list({ lookup_keys: [look], active: true, limit: 1 })).data[0];
    if (have?.unit_amount === cents[plan] && have.tax_behavior === 'inclusive') return have.id;
    if (!(await s.products.retrieve(product(plan)).catch(none)))
      // Software as a service, for a person and not a firm (docs.stripe.com/payments/managed-payments/eligibility).
      await s.products.create({ id: product(plan), name: PLANS[plan], tax_code: 'txcd_10103000' }).catch((e: any) => {
        if (e?.code !== 'resource_already_exists') throw e;
      });
    return (
      await s.prices.create({
        product: product(plan),
        currency: 'usd',
        unit_amount: cents[plan],
        recurring: { interval: 'month' },
        // Somebody buying for themselves is shown what they pay: the tax is inside of it.
        tax_behavior: 'inclusive',
        lookup_key: look,
        transfer_lookup_key: true,
      })
    ).id;
  };
  /** Asked for once, and again only if it did not come. */
  const once = <T>(get: () => Promise<T>) => {
    let was: Promise<T> | null = null;
    return () =>
      (was ??= get().catch((e) => {
        was = null;
        throw e;
      }));
  };
  const price = { pro: once(() => make('pro')), ultra: once(() => make('ultra')) };
  /** Stripe's page for the card and the bills, as it should be: they can end it there, and go from one plan to the other. */
  let home = '';
  const portal = once(async () => {
    const want = {
      business_profile: home.startsWith('https:') ? { privacy_policy_url: `${home}/privacy`, terms_of_service_url: `${home}/terms` } : {},
      features: {
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: { enabled: true, mode: 'at_period_end' as const },
        subscription_update: {
          enabled: true,
          default_allowed_updates: ['price' as const],
          proration_behavior: 'always_invoice' as const,
          products: await Promise.all((['pro', 'ultra'] as const).map(async (p) => ({ product: product(p), prices: [await price[p]()] }))),
        },
      },
    };
    const have = (await s.billingPortal.configurations.list({ active: true, limit: 100 })).data.find((c) => c.metadata?.forenod === WHAT);
    return (have ? await s.billingPortal.configurations.update(have.id, want) : await s.billingPortal.configurations.create({ metadata: { forenod: WHAT }, ...want })).id;
  });
  return {
    /** Stripe's page to pay on. */
    async open(o: { plan: DeskBuy; who: string; mail: string; customer?: string; app: string; lang: DeskTongue; /** Opened while signing up: whoever leaves it unpaid is back at the question, not in the settings of a desk they have not seen (C191). */ door?: boolean }): Promise<{ id: string; url: string }> {
      const metadata = { what: WHAT, desk: o.who, plan: o.plan };
      const x = await s.checkout.sessions.create({
        mode: 'subscription',
        line_items: [{ quantity: 1, price: await price[o.plan]() }],
        ...(o.customer ? { customer: o.customer } : { customer_email: o.mail }),
        client_reference_id: o.who,
        locale: o.lang,
        metadata,
        subscription_data: { metadata },
        success_url: `${o.app}/api/masa/odendi?session={CHECKOUT_SESSION_ID}`,
        cancel_url: `${o.app}${o.door ? '/start?plan' : '/dashboard#ayarlar'}`,
        managed_payments: { enabled: true },
      } as Stripe.Checkout.SessionCreateParams);
      if (!x.url) throw new Error('no_url');
      return { id: x.id, url: x.url };
    },
    /** What came of a page that was opened: paid, still open, or neither. The same answer whenever it is asked. */
    async came(session: string): Promise<{ sold: DeskSold } | { url: string; plan: string; lang: string } | null> {
      const x = await s.checkout.sessions.retrieve(session, { expand: ['subscription'] }).catch(none);
      if (!x || x.metadata?.what !== WHAT || !x.metadata.desk) return null;
      if (x.status === 'open') return x.url ? { url: x.url, plan: x.metadata.plan ?? '', lang: x.locale ?? '' } : null;
      if (x.status !== 'complete' || x.payment_status === 'unpaid') return null;
      const paid = x.subscription && typeof x.subscription !== 'string' ? stands(x.subscription) : null;
      return paid && { sold: { ...paid, who: x.metadata.desk } };
    },
    /** How it stands with what somebody pays for, or null when it is over. */
    async paid(sub: string): Promise<DeskPaid | null> {
      const x = await s.subscriptions.retrieve(sub).catch(none);
      return x && stands(x);
    },
    /** Stripe's page for the card, the bills and ending it; or, with `to`, the one that says what going over to that plan costs today, for them to press. */
    async manage(o: { customer: string; app: string; lang: DeskTongue; sub?: string; to?: DeskBuy; /** Straight to where it is ended: one press there, and it is (C189). */ end?: boolean }): Promise<string> {
      home ||= o.app;
      const back = `${o.app}/api/masa/odendi`,
        item = o.sub && o.to ? (await s.subscriptions.retrieve(o.sub)).items.data[0] : undefined;
      return (
        await s.billingPortal.sessions.create({
          customer: o.customer,
          configuration: await portal(),
          locale: o.lang,
          return_url: back,
          ...(item && o.sub && o.to
            ? {
                flow_data: {
                  type: 'subscription_update_confirm' as const,
                  subscription_update_confirm: { subscription: o.sub, items: [{ id: item.id, quantity: 1, price: await price[o.to]() }] },
                  after_completion: { type: 'redirect' as const, redirect: { return_url: back } },
                },
              }
            : o.end && o.sub
              ? { flow_data: { type: 'subscription_cancel' as const, subscription_cancel: { subscription: o.sub }, after_completion: { type: 'redirect' as const, redirect: { return_url: back } } } }
              : {}),
        })
      ).url;
    },
    /** Nothing is taken from them any more, from now on. A page that was left open cannot be paid on either. */
    async end(o: { sub?: string; session?: string }): Promise<void> {
      const left = o.session ? await this.came(o.session) : null;
      if (left && 'url' in left) await s.checkout.sessions.expire(o.session!);
      for (const sub of new Set([o.sub, left && 'sold' in left ? left.sold.sub : undefined])) if (sub && (await this.paid(sub))) await s.subscriptions.cancel(sub);
    },
  };
}
export type DeskTill = ReturnType<typeof deskTill>;
let made: { key: string; till: DeskTill } | null = null;
export function deskTillFor(key: string, cents: DeskPrices): DeskTill {
  if (made?.key !== key) made = { key, till: deskTill(new Stripe(key, { apiVersion: '2026-12-16.endive' as any, maxNetworkRetries: 2, timeout: 12_000 }), cents) };
  return made.till;
}
