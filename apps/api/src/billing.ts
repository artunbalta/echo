import Stripe from 'stripe';
import { json, sql } from '@forenod/db';
import { newId, shaHex, utf8ToBytes } from '@forenod/record';
import { Fail, iso, type Ctx } from './env.ts';
import { FOUNDING_SEATS, planOf, savePlan, type PlanName } from './plans.ts';
import { MOST, PRICES, SIZES, TRIAL, fits, isTeam, type Price, type PriceId, type SizeId } from './prices.ts';
import { post } from './email.ts';
import type { User } from './account.ts';
import { track } from './analytics.ts';

export const priceInfo = (p: PriceId): Price => PRICES[p];
const API = '2026-12-16.endive';
const DAY = 86_400_000;
export const practice = (c: Ctx): boolean => !c.env.stripe.key;
export const webhookSecret = (c: Ctx): string =>
  c.env.stripe.webhook || 'whsec_' + shaHex(utf8ToBytes('practice'), utf8ToBytes(c.secret)).slice(0, 32);

const clients = new WeakMap<Ctx, Stripe>();
/** Stripe's own library in both cases. Without a key its requests are answered by a stand-in inside this server, so every step can be tried with no account and no card. */
export function stripe(c: Ctx): Stripe {
  let s = clients.get(c);
  if (!s) {
    if (practice(c) && !c.env.local) throw new Fail(503, 'billing_off', 'Payments are not set up yet.');
    s = practice(c)
      ? new Stripe('sk_test_practice', {
          httpClient: Stripe.createFetchHttpClient(((u: any, i: any) =>
            standIn(c, String(u), i)) as typeof fetch),
          maxNetworkRetries: 0,
        })
      : new Stripe(c.env.stripe.key!, { apiVersion: API as any, maxNetworkRetries: 2 });
    clients.set(c, s);
  }
  return s;
}
const priceOf = async (c: Ctx, p: PriceId): Promise<string> => {
  const id = c.env.stripe.prices[p];
  if (id) return id;
  if (practice(c)) return `price_${p}`;
  const r = await stripe(c).prices.list({ lookup_keys: [`forenod_${p}`], active: true, limit: 1 });
  if (!r.data[0])
    throw new Fail(503, 'price_missing', 'This price is not set up in Stripe yet. Run npm run stripe:setup.');
  return r.data[0].id;
};
/** Which of our prices somebody is paying. The price itself says so; what was written down when they first bought only counts when nothing else is known, since a plan can be changed later. */
function priceId(c: Ctx, price: any, bought?: string): PriceId | undefined {
  const key = String(price?.lookup_key ?? '').replace(/^forenod_/, '');
  if (key in PRICES) return key as PriceId;
  const named = Object.entries(c.env.stripe.prices).find(([, id]) => id && id === price?.id)?.[0];
  if (named) return named as PriceId;
  const product = typeof price?.product === 'string' ? price.product : price?.product?.id;
  const every = price?.recurring?.interval === 'year' ? 'year' : 'month';
  if (product === 'forenod_team')
    return SIZES.find((z) => z.amount === price?.unit_amount)?.price ?? 'team_10';
  if (product === 'forenod_pro')
    return bought === 'founding' && every === 'month' ? 'founding' : `pro_${every}`;
  return bought && bought in PRICES
    ? (bought as PriceId)
    : bought?.startsWith('team')
      ? 'team_10'
      : undefined;
}
const planFor = (p: string | undefined): PlanName => (p && isTeam(p) ? 'team' : 'pro');
/** For how many people it is: a size says so itself, and a price from before there were sizes was paid for each person. */
const sizeIn = (p: string | undefined, quantity?: number | null): number | null =>
  p && isTeam(p) ? Math.max(PRICES[p].size, fits(quantity ?? 1)?.size ?? MOST) : null;
/** Running, and with somebody's card behind it. A team whose payer has left has a plan to the end of the period and nobody's card. */
const live = (p: any): boolean =>
  !!p &&
  p.plan !== 'free' &&
  !!p.subscription &&
  !!p.customer &&
  ['active', 'trialing', 'past_due'].includes(p.status);
const planRow = (c: Ctx, owner: string): Promise<any> =>
  c.db.one(sql`select * from plans where owner = ${owner}`);
const teamRun = (c: Ctx, user: string): Promise<any> =>
  c.db.one(
    sql`select o.id, o.name from orgs o join org_members m on m.org_id = o.id where m.user_id = ${user} and m.role = 'admin'`,
  );
const peopleIn = async (c: Ctx, org: string): Promise<number> =>
  (await c.db.one(sql`select count(*)::int as n from org_members where org_id = ${org}`))!.n;
/** A size that would not hold the people who are in already cannot be taken. Growing out of one is another matter: nobody is cut off for that. A trial is for anybody who could take a size after it. */
const holds = async (c: Ctx, org: string, price: PriceId): Promise<void> => {
  const n = await peopleIn(c, org),
    size = price === TRIAL.price ? MOST : PRICES[price as SizeId].size;
  if (n > size)
    throw new Fail(
      409,
      'too_small',
      n > MOST
        ? `There are ${n} people in your team. For more than ${MOST}, write to us.`
        : `There are ${n} people in your team, and this size is for up to ${size}. Take the one for up to ${fits(n)!.size}.`,
    );
};
/**
 * What a team paid for its trial comes off the first month it goes on with. It is one coupon with the team's own name, good for one bill, so
 * it cannot be used twice, and a till that was left half way has used nothing.
 */
async function credited(c: Ctx, owner: string, cents: number): Promise<{ discounts?: { coupon: string }[] }> {
  if (!cents) return {};
  const id = `trial_${owner}`;
  await stripe(c)
    .coupons.create({
      id,
      name: 'The trial, already paid',
      amount_off: cents,
      currency: 'usd',
      duration: 'once',
      max_redemptions: 1,
      metadata: { owner },
    })
    .catch((e: any) => {
      if (e?.code !== 'resource_already_exists') throw e;
    });
  return { discounts: [{ coupon: id }] };
}
const unknown = (e: any): undefined => {
  if (e?.code !== 'resource_missing') throw e;
};
/** The money for the trial went back, so none of it comes off a month any more: not at a till that is still open, and not off the next bill of a subscription it waits on. */
async function uncredited(c: Ctx, owner: string, subscription: string | null): Promise<void> {
  const id = `trial_${owner}`;
  await stripe(c).coupons.del(id).catch(unknown);
  if (!subscription) return;
  const s = await stripe(c)
    .subscriptions.retrieve(subscription, { expand: ['discounts'] })
    .catch(unknown);
  const all = (s?.discounts ?? []) as any[];
  const rest = all.filter((d) => idOf(d.source?.coupon) !== id);
  if (!s || s.status === 'canceled' || rest.length === all.length) return;
  await stripe(c).subscriptions.update(subscription, {
    discounts: rest.length ? rest.map((d) => ({ discount: d.id as string })) : '',
  });
}
/** A team is tried once, and it is no other team for having been made again: whoever made one that was tried, or paid for it, has had their thirty days. */
const triedOne = async (c: Ctx, user: string, org: string): Promise<boolean> =>
  !!(await c.db.one(
    sql`select 1 as x from admin_log l join plans p on p.owner = l.target where l.actor = ${user} and l.action in ('team.created', 'trial.begun') and p.trial_used and p.owner <> ${org} limit 1`,
  ));
export async function foundingLeft(c: Ctx): Promise<number> {
  return Math.max(
    0,
    FOUNDING_SEATS - (await c.db.one(sql`select count(*)::int as n from plans where founding`))!.n,
  );
}

export async function checkout(c: Ctx, u: User, o: { price: PriceId }): Promise<{ url: string }> {
  if (u.anonymous || !u.email) throw new Fail(401, 'sign_in');
  const team = isTeam(o.price);
  const once = o.price === TRIAL.price;
  const plan = await planOf(c.db, c, u.id);
  let owner = u.id;
  if (team) {
    const org = await teamRun(c, u.id);
    if (!org) throw new Fail(409, 'no_team', 'Name your team first.');
    owner = org.id;
    const row = await planRow(c, owner);
    if (live(row))
      throw new Fail(409, 'already_team', 'Your team has a plan. Change it on the billing page.');
    if (once && (row?.trial_used || row?.paid_at))
      throw new Fail(409, 'trial_used', 'A team is tried once. Take the size that fits you.');
    if (once && (await triedOne(c, u.id, owner)))
      throw new Fail(
        409,
        'trial_used',
        'You have had the thirty days with another team. Take the size that fits you, or write to us.',
      );
    await holds(c, owner, o.price);
    if (!once && live(await planRow(c, u.id))) {
      await change(c, u, { price: o.price }); // Pro becomes Team: the same subscription, not a second one
      return { url: `${c.env.app}/app/billing?done=1` };
    }
  } else if (plan.name === 'pro')
    throw new Fail(409, 'already', 'You already have Pro. Change it on the billing page.');
  if (o.price === 'founding') {
    const w = await c.db.one(sql`select position from waitlist where email = ${u.email}`);
    if (!w || w.position > FOUNDING_SEATS || (await foundingLeft(c)) < 1)
      throw new Fail(
        403,
        'founding_over',
        'The founding price is for the first five hundred people on the list.',
      );
  }
  const have = await planRow(c, owner);
  const credit: number = team && !once ? (have?.credit ?? 0) : 0;
  const metadata = { owner, user: u.id, price: o.price, ...(credit ? { credit: String(credit) } : {}) };
  const s = await stripe(c).checkout.sessions.create(
    {
      mode: once ? 'payment' : 'subscription',
      line_items: [{ price: await priceOf(c, o.price), quantity: 1 }],
      client_reference_id: owner,
      ...(have?.customer ? { customer: have.customer } : { customer_email: u.email }),
      success_url: `${c.env.app}/app/billing?done=1`,
      cancel_url: `${c.env.app}/app/billing`,
      metadata,
      ...(once ? {} : { subscription_data: { metadata } }),
      ...(await credited(c, owner, credit)),
      ...(practice(c) ? {} : ({ managed_payments: { enabled: true } } as any)),
    },
    { idempotencyKey: newId('idem') },
  );
  await track(c, 'checkout_started', { user: u.id, props: { price: o.price } });
  if (!s.url) throw new Fail(502, 'no_url');
  return { url: s.url };
}

/** Pro monthly or yearly, a team's next size, or Pro turned into Team. There is one subscription and it changes; a second one is never made. Stripe puts the difference on the next bill. */
export async function change(c: Ctx, u: User, o: { price: PriceId }): Promise<{ ok: true }> {
  const org = await teamRun(c, u.id);
  const teams = org ? await planRow(c, org.id) : undefined;
  const mine = await planRow(c, u.id);
  const now = live(teams) ? teams : live(mine) ? mine : undefined;
  if (!now) throw new Fail(409, 'no_customer', 'There is no subscription to change.');
  const s = await stripe(c).subscriptions.retrieve(now.subscription);
  const item = s.items.data[0]!;
  const was = priceId(c, item.price, s.metadata.price);
  if (o.price === 'founding' && was !== 'founding')
    throw new Fail(
      403,
      'founding_over',
      'The founding price is for the first five hundred people on the list.',
    );
  const team = isTeam(o.price);
  if (o.price === TRIAL.price)
    throw new Fail(409, 'trial_used', 'You have a plan already. Take the size that fits you.');
  if (now === teams && !team)
    throw new Fail(409, 'is_team', 'A team plan ends by cancelling it. Pro can be taken after that.');
  if (team && !org) throw new Fail(409, 'no_team', 'Name your team first.');
  if (team) await holds(c, org.id, o.price);
  // a team that was tried, run by somebody who pays for Pro: their subscription becomes the team's, and what the trial cost comes off it
  const credit: number = team ? (teams?.credit ?? 0) : 0;
  const out = await stripe(c).subscriptions.update(s.id, {
    items: [{ id: item.id, price: await priceOf(c, o.price), quantity: 1 }],
    metadata: {
      owner: team ? org.id : u.id,
      user: u.id,
      price: o.price,
      ...(credit ? { credit: String(credit) } : {}),
    },
    proration_behavior: 'create_prorations',
    ...(await credited(c, org?.id, credit)),
    ...(s.cancel_at_period_end ? { cancel_at_period_end: false } : {}),
  });
  await settle(c, out);
  return { ok: true };
}
/** Somebody whose team pays for them can let their own Pro run out. */
export async function endOwn(c: Ctx, u: User): Promise<{ ok: true }> {
  const p = await planRow(c, u.id);
  if (!live(p)) throw new Fail(409, 'no_customer', 'There is no subscription to end.');
  await settle(c, await stripe(c).subscriptions.update(p.subscription, { cancel_at_period_end: true }));
  return { ok: true };
}
/** Nobody goes on paying for an account that is gone. If Stripe can't be reached nothing has been deleted yet, and the person is told. A team with other people in it keeps what was paid for, to the end of the period. */
export async function endForGood(c: Ctx, user: string): Promise<void> {
  const teams = await c.db.all(
    sql`select p.*, (select count(*)::int from org_members m where m.org_id = o.id and m.user_id <> ${user}) as others from orgs o join plans p on p.owner = o.id where o.owner = ${user}`,
  );
  for (const p of [await planRow(c, user), ...teams])
    if (p?.subscription && p.status !== 'canceled')
      try {
        if (p.others) await stripe(c).subscriptions.update(p.subscription, { cancel_at_period_end: true });
        else await stripe(c).subscriptions.cancel(p.subscription);
      } catch (e: any) {
        if (e?.code !== 'resource_missing')
          throw new Fail(
            502,
            'stripe_busy',
            'Your subscription could not be ended just now, so nothing was deleted. Try again in a minute.',
          );
      }
}

/** How many are in, by how many that is over the size they have, which size would hold them, and what a trial did or could take off the first month. */
async function sizeUp(c: Ctx, user: string, org: string, size: number | null, row: any) {
  const people = await peopleIn(c, org),
    up = fits(people);
  return {
    people,
    /** invitations still out: a size that would be too small with them is said to be, before it is taken */
    coming: (await c.db.one(
      sql`select count(*)::int as n from org_invites where org_id = ${org} and used_at is null and expires_at > ${iso(c.now())}`,
    ))!.n as number,
    size,
    over: size ? Math.max(0, people - size) : 0,
    /** the one to take when they are over, or the smallest that fits while they have none */
    next: up && (!size || people > size) ? up.price : null,
    /** in cents: comes off the first month they go on with */ credit: (row?.credit ?? 0) as number,
    /** the trial is still theirs to take */ trial:
      !size && !row?.trial_used && !row?.paid_at && !(await triedOne(c, user, org)),
  };
}

/** What the billing page shows: the plan, what this month has used, and whether the founding price is this person's to take. */
export async function standing(c: Ctx, u: User) {
  const plan = await planOf(c.db, c, u.id);
  const { monthly, tools } = await import('./agent.ts');
  const used = await c.db.as(u.id, async (t) => ({
    seals: await monthly(t, u.id, c.now()),
    tools: await tools(t, u.id),
    grants: (await t.one(
      sql`select count(*) filter (where status = 'active')::int as active, count(*) filter (where status = 'paused')::int as paused from grants where user_id = ${u.id} and status in ('active', 'paused') and not rehearsal`,
    ))! as { active: number; paused: number },
  }));
  const w = u.email ? await c.db.one(sql`select position from waitlist where email = ${u.email}`) : undefined;
  const left = await foundingLeft(c);
  const own = await planRow(c, u.id);
  const waiting = used.grants.paused
    ? await c.db.as(u.id, (t) =>
        t.all(
          sql`select id, type, level, status from grants where user_id = ${u.id} and status in ('active', 'paused') and not rehearsal order by created_at`,
        ),
      )
    : [];
  const boss = plan.org?.role === 'admin' ? await planRow(c, plan.org.id) : undefined;
  const runs = plan.name === 'team' && plan.org?.role === 'admin';
  return {
    plan,
    used,
    waiting,
    founding:
      w && w.position <= FOUNDING_SEATS && left > 0 && !plan.customer
        ? { place: w.position as number }
        : null,
    manage: plan.name === 'team' ? runs && plan.customer : !!own?.customer,
    /** there is a subscription of theirs that can be changed here, without going to Stripe */
    change: runs ? live(boss) : plan.name === 'pro' && live(own),
    /** for whoever runs a team, whatever it pays */
    team: plan.org?.role === 'admin' ? await sizeUp(c, u.id, plan.org.id, plan.size, boss) : null,
    /** their own Pro, still running while a team pays for them */
    own:
      plan.name === 'team' && live(own)
        ? {
            ends: own.cancel_at_end as boolean,
            periodEnd: own.period_end ? new Date(own.period_end).toISOString() : null,
          }
        : null,
    practice: practice(c) && c.env.local,
    open: !practice(c) || c.env.local,
  };
}

/** The customer's page as `npm run stripe:setup` made it, or the account's own when there is none. Asked once. Pro and Team have a page each, so nobody lands on the other's prices. */
const portals = new WeakMap<Ctx, Map<string, string>>();
async function portalPage(c: Ctx, plan: PlanName): Promise<string | undefined> {
  if (practice(c)) return undefined;
  const known = portals.get(c) ?? new Map<string, string>();
  portals.set(c, known);
  if (!known.size)
    for (const p of (await stripe(c).billingPortal.configurations.list({ active: true, limit: 100 })).data)
      if (p.metadata?.forenod) known.set(p.metadata.forenod, p.id);
  return known.get(plan === 'team' ? 'team' : 'pro');
}
export async function portal(c: Ctx, u: User): Promise<{ url: string }> {
  const plan = await planOf(c.db, c, u.id);
  const team = plan.name === 'team' && plan.org?.role === 'admin';
  const p = await planRow(c, team ? plan.org!.id : u.id);
  if (!p?.customer) throw new Fail(409, 'no_customer', 'There is no subscription to manage.');
  const configuration = await portalPage(c, team ? 'team' : 'pro');
  const s = await stripe(c).billingPortal.sessions.create({
    customer: p.customer,
    return_url: `${c.env.app}/app/billing`,
    ...(configuration ? { configuration } : {}),
  });
  return { url: s.url };
}

const time = (s?: number | null): string | null => (s ? iso(s * 1000) : null);
/** What Stripe says is what counts; the page after checkout is only a page. */
export async function webhook(c: Ctx, body: string, sig: string | null): Promise<{ ok: true; seen?: true }> {
  let ev: Stripe.Event;
  try {
    ev = await Stripe.webhooks.constructEventAsync(
      body,
      sig ?? '',
      webhookSecret(c),
      300,
      Stripe.createSubtleCryptoProvider(),
      Math.floor(c.now() / 1000),
    );
  } catch {
    throw new Fail(400, 'bad_signature');
  }
  if (
    !(await c.db.run(
      sql`insert into stripe_events (id, type) values (${ev.id}, ${ev.type}) on conflict do nothing`,
    ))
  )
    return { ok: true, seen: true };
  try {
    await apply(c, ev);
  } catch (e) {
    await c.db.run(sql`delete from stripe_events where id = ${ev.id}`);
    throw e;
  }
  return { ok: true };
}
const idOf = (x: any): string | null => (typeof x === 'string' ? x : (x?.id ?? null));
/** Whose plan a subscription or an invoice belongs to. */
async function whose(c: Ctx, o: any): Promise<any> {
  const sub = idOf(o.parent?.subscription_details?.subscription ?? o.subscription);
  const cus = idOf(o.customer);
  return (
    (sub && (await c.db.one(sql`select * from plans where subscription = ${sub}`))) ||
    (cus ? await c.db.one(sql`select * from plans where customer = ${cus}`) : undefined)
  );
}
/** Writes down how a subscription stands. An old subscription that ends says nothing about a newer one. */
async function settle(c: Ctx, s: any): Promise<void> {
  const owner: string | undefined =
    s.metadata?.owner ??
    (await c.db.one(sql`select owner from plans where subscription = ${s.id}`))?.owner ??
    (await whose(c, s))?.owner;
  if (
    !owner ||
    !(await c.db.one(
      sql`select id from users where id = ${owner} union all select id from orgs where id = ${owner}`,
    ))
  )
    return;
  const was = await planRow(c, owner);
  const bad = s.status === 'past_due' || s.status === 'unpaid';
  const ended = s.status === 'canceled' || s.status === 'incomplete_expired';
  // one that never came to anything (the bank refused the first month) was nobody's plan either: a trial goes on, with what it is worth
  if (s.status === 'incomplete' || (ended && was?.subscription !== s.id)) {
    // and what it had taken at Stripe is free again for the next till
    if (s.status === 'incomplete_expired' && s.metadata?.credit && was?.credit)
      await stripe(c).coupons.del(`trial_${owner}`).catch(unknown);
    return;
  }
  const it = s.items?.data?.[0];
  const price = priceId(c, it?.price, s.metadata?.price);
  await savePlan(c.db, owner, {
    plan: ended ? 'free' : planFor(price),
    status: bad ? 'past_due' : ended ? 'canceled' : s.status,
    cycle: it?.price?.recurring?.interval ?? null,
    seats: sizeIn(price, it?.quantity),
    period_end: time(it?.current_period_end ?? s.current_period_end),
    cancel_at_end: !ended && (!!s.cancel_at_period_end || !!s.cancel_at),
    grace_until: bad
      ? was?.grace_until
        ? iso(new Date(was.grace_until).getTime())
        : iso(c.now() + 7 * DAY)
      : null,
    customer: idOf(s.customer),
    subscription: s.id,
    ...(ended ? {} : { founding: price === 'founding' }),
  });
  if (s.metadata?.credit) await c.db.run(sql`update plans set credit = 0 where owner = ${owner}`);
  // Pro that became Team: the subscription now belongs to the team, and the person's own line is empty again
  for (const x of await c.db.all(
    sql`update plans set plan = 'free', status = 'active', cycle = null, seats = null, period_end = null, cancel_at_end = false, grace_until = null, customer = null, subscription = null, founding = false, updated_at = now() where subscription = ${s.id} and owner <> ${owner} returning owner`,
  ))
    c.bus.send(x.owner, { kind: 'plan', name: 'team' });
  if (ended) await trimAll(c, owner);
  else if (!bad) await unpause(c, owner);
}
async function apply(c: Ctx, ev: Stripe.Event): Promise<void> {
  const o = ev.data.object as any;
  switch (ev.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const owner = o.client_reference_id ?? o.metadata?.owner;
      if (!owner || o.payment_status === 'unpaid') return;
      if (o.metadata?.price === TRIAL.price) return beginTrial(c, owner, o);
      // this can be told of late, after the size was changed or the plan was over: what counts is how the subscription stands now
      const sub = idOf(o.subscription);
      if (sub) await settle(c, await stripe(c).subscriptions.retrieve(sub));
      await track(c, 'subscription_active', { user: o.metadata?.user, props: { price: o.metadata?.price } });
      return;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      // events can come in the wrong order, so what counts is how the subscription stands now
      return settle(
        c,
        await stripe(c)
          .subscriptions.retrieve(o.id)
          .catch(() => o),
      );
    case 'customer.subscription.deleted': {
      const p = await whose(c, { ...o, subscription: o.id });
      await settle(c, { ...o, status: 'canceled' });
      const who = o.metadata?.user ?? (p?.owner?.startsWith('usr_') ? p.owner : undefined);
      await track(c, 'subscription_cancelled', { user: who });
      return;
    }
    case 'invoice.payment_failed': {
      const p = await whose(c, o);
      if (!p || p.status === 'past_due') return;
      await savePlan(c.db, p.owner, {
        plan: p.plan,
        status: 'past_due',
        cancel_at_end: p.cancel_at_end,
        grace_until: iso(c.now() + 7 * DAY),
      });
      const u = await c.db.one(
        sql`select email, lang from users where id = ${p.owner} or id = (select owner from orgs where id = ${p.owner})`,
      );
      if (!u?.email) return;
      await post(c, {
        kind: 'payment',
        to: u.email,
        subject: u.lang === 'tr' ? 'Ödeme geçmedi' : 'The payment didn’t go through',
        lines:
          u.lang === 'tr'
            ? [
                'Forenod ödemen geçmedi. Yedi gün boyunca hiçbir şey değişmiyor.',
                'Sonrasında ücretsiz plana geçersin: bir eylem açık kalır, ötekiler silinmez, bekler.',
                { link: 'Ödeme yöntemini güncelle', url: `${c.env.app}/app/billing` },
              ]
            : [
                'Your payment for Forenod didn’t go through. Nothing changes for seven days.',
                'After that you are on the free plan: one action stays on, the others are paused, not deleted.',
                { link: 'Update the payment method', url: `${c.env.app}/app/billing` },
              ],
      });
      return;
    }
    case 'invoice.paid': {
      const p = await whose(c, o);
      if (p?.status !== 'past_due') return;
      await savePlan(c.db, p.owner, {
        plan: p.plan,
        status: 'active',
        cancel_at_end: p.cancel_at_end,
        grace_until: null,
      });
      await unpause(c, p.owner);
      return;
    }
    case 'charge.refunded':
    case 'charge.dispute.created':
    case 'charge.dispute.funds_withdrawn':
      // a trial whose money has gone back is over, and takes nothing off a month: given back by us, or taken back by their bank.
      // A bank that only asks (`warning_…`) has taken nothing yet
      if (
        (ev.type === 'charge.refunded' ? o.refunded : !o.status?.startsWith('warning')) &&
        idOf(o.payment_intent)
      ) {
        const p = await c.db.one(
          sql`update plans set credit = 0, period_end = case when cycle = 'once' then ${iso(c.now())} else period_end end where trial_payment = ${idOf(o.payment_intent)} returning owner, cycle, subscription`,
        );
        if (p?.cycle === 'once') await endTrial(c, p.owner);
        if (p) await uncredited(c, p.owner, p.subscription);
      }
    // falls through: somebody should look at every one of them
    case 'refund.created':
      await c.db.run(
        sql`insert into admin_log (id, actor, action, target) values (${newId('log')}, 'stripe', ${ev.type}, ${idOf(o.customer) ?? o.charge ?? null})`,
      );
      return;
  }
}
/** A team's thirty days. They are paid for once and end by themselves, and there is no subscription behind them. */
async function beginTrial(c: Ctx, owner: string, o: any): Promise<void> {
  const row = await planRow(c, owner);
  // Stripe tells of it again when something broke half way. It is the same money, and nobody is to give it back
  if (row?.trial_payment && row.trial_payment === idOf(o.payment_intent)) return unpause(c, owner);
  // paid twice, from two windows: the second is for a person to give back, and does not add a month
  if (row?.trial_used || live(row)) {
    await c.db.run(
      sql`insert into admin_log (id, actor, action, target) values (${newId('log')}, 'stripe', 'trial.paid_twice', ${owner})`,
    );
    return;
  }
  await savePlan(c.db, owner, {
    plan: 'team',
    status: 'active',
    cycle: 'once',
    seats: TRIAL.size,
    period_end: iso(c.now() + TRIAL.days * DAY),
    cancel_at_end: true,
    customer: idOf(o.customer),
  });
  await c.db.run(
    sql`update plans set trial_used = true, credit = ${TRIAL.amount}, trial_payment = ${idOf(o.payment_intent)} where owner = ${owner}`,
  );
  if (o.metadata?.user)
    await c.db.run(
      sql`insert into admin_log (id, at, actor, action, target) values (${newId('log')}, ${iso(c.now())}, ${o.metadata.user}, 'trial.begun', ${owner})`,
    );
  await track(c, 'subscription_active', { user: o.metadata?.user, props: { price: TRIAL.price } });
  await unpause(c, owner);
}
/** The day has come, or the money went back. What was paid still waits for the first month, unless it went back too. */
export async function endTrial(c: Ctx, owner: string): Promise<void> {
  if (
    await c.db.run(
      sql`update plans set plan = 'free', status = 'canceled', cancel_at_end = false, updated_at = now() where owner = ${owner} and cycle = 'once' and plan <> 'free' and period_end <= ${iso(c.now())}`,
    )
  )
    await trimAll(c, owner);
}
/** Five days before a trial is over, to whoever runs the team: that it ends by itself, and what going on would cost. Nobody is charged for having forgotten. */
export async function trialEnds(c: Ctx, org: string): Promise<{ sent: number }> {
  const p = (await planRow(c, org))!;
  const to = await c.db.all(
    sql`select u.email, u.lang, u.tz from org_members m join users u on u.id = m.user_id where m.org_id = ${org} and m.role = 'admin' and u.email is not null`,
  );
  for (const u of to) {
    const tr = u.lang === 'tr';
    const day = new Intl.DateTimeFormat(tr ? 'tr-TR' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      timeZone: u.tz || 'UTC',
    }).format(new Date(p.period_end));
    const usd = (cents: number): string => (tr ? `${usdOf(cents, 'tr-TR')} $` : `$${usdOf(cents, 'en-US')}`);
    const each = SIZES.map((z) => [
      tr ? `${z.size} kişiye kadar` : `Up to ${z.size} people`,
      usd(Math.max(0, z.amount - p.credit)),
      usd(z.amount),
    ]);
    await post(c, {
      kind: 'trial',
      to: u.email,
      subject: tr ? `Takımının denemesi ${day} günü bitiyor` : `Your team’s trial ends on ${day}`,
      lines: tr
        ? [
            'Kendiliğinden biter. Bir şey yapmazsan başka para çekilmez ve hiçbir şey silinmez; ödünç verilen yankılar cevap vermeyi bırakır.',
            { head: 'Sürdürürsen' },
            { table: [['', 'İlk ay', 'Sonraki her ay'], ...each] },
            'Denemeye ödediğin ilk aydan düşülür.',
            { link: 'Cuma sayfası: şimdiye kadar ne yaptı', url: `${c.env.app}/app/team/friday` },
            { link: 'Büyüklüğünü seç', url: `${c.env.app}/app/billing` },
          ]
        : [
            'It ends by itself. If you do nothing, nothing more is charged and nothing is deleted; the echoes people have lent stop answering.',
            { head: 'If you go on' },
            { table: [['', 'First month', 'Each month after'], ...each] },
            'What you paid for the trial comes off the first month.',
            { link: 'The Friday page: what it did so far', url: `${c.env.app}/app/team/friday` },
            { link: 'Take your size', url: `${c.env.app}/app/billing` },
          ],
    });
  }
  return { sent: to.length };
}
const usdOf = (cents: number, locale: string): string => (cents / 100).toLocaleString(locale);
const people = async (c: Ctx, owner: string): Promise<string[]> =>
  owner.startsWith('usr_')
    ? [owner]
    : (await c.db.all(sql`select user_id from org_members where org_id = ${owner}`)).map((r) => r.user_id);
/** Back on the free plan, one action stays on (the person chooses which); the others wait and are not lost. */
export async function trim(c: Ctx, user: string, keep?: string): Promise<void> {
  const plan = await planOf(c.db, c, user);
  if (plan.limits.grants === null) return;
  const { write } = await import('./record.ts');
  await c.db.as(user, async (t) => {
    const gs = await t.all(
      sql`select id, type, status from grants where user_id = ${user} and status in ('active', 'paused') and not rehearsal order by (id = ${keep ?? ''}) desc, (status = 'active') desc, created_at`,
    );
    for (const [i, g] of gs.entries()) {
      const want = i < plan.limits.grants! ? 'active' : 'paused';
      if (g.status === want) continue;
      await t.run(sql`update grants set status = ${want} where id = ${g.id}`);
      await write(t, c, user, [
        {
          type: want === 'active' ? 'grant.resumed' : 'grant.paused',
          data: { grant: g.id, action_type: g.type, why: 'plan' },
        },
      ]);
    }
  });
  c.bus.send(user, { kind: 'plan', name: plan.name });
}
const trimAll = async (c: Ctx, owner: string): Promise<void> => {
  for (const u of await people(c, owner)) await trim(c, u);
};
async function unpause(c: Ctx, owner: string): Promise<void> {
  const { write } = await import('./record.ts');
  for (const u of await people(c, owner)) {
    await c.db.as(u, async (t) => {
      for (const g of await t.all(
        sql`update grants set status = 'active' where user_id = ${u} and status = 'paused' returning id, type`,
      ))
        await write(t, c, u, [
          { type: 'grant.resumed', data: { grant: g.id, action_type: g.type, why: 'plan' } },
        ]);
    });
    c.bus.send(u, { kind: 'plan', name: 'pro' });
  }
}

// The stand-in. It knows the few requests this server makes of Stripe and sends back the same events, signed the same way.
const ok = (x: unknown, status = 200): Response =>
  new Response(JSON.stringify(x), {
    status,
    headers: { 'content-type': 'application/json', 'request-id': 'req_practice' },
  });
const keep = (c: Ctx, id: string, kind: string, data: any) =>
  c.db.run(
    sql`insert into practice (id, kind, data) values (${id}, ${kind}, ${json(data)}) on conflict (id) do update set data = excluded.data`,
  );
export const practiceGet = async (c: Ctx, id: string): Promise<any> =>
  (await c.db.one(sql`select data from practice where id = ${id}`))?.data;
async function standIn(c: Ctx, u: string, init: { method?: string; body?: string } = {}): Promise<Response> {
  const url = new URL(u);
  const f = new URLSearchParams(init.body ?? url.search);
  const path = url.pathname;
  const get = (k: string) => f.get(k);
  const missing = ok(
    {
      error: {
        type: 'invalid_request_error',
        code: 'resource_missing',
        message: `The practice Stripe does not know ${init.method} ${path}`,
      },
    },
    404,
  );
  if (path === '/v1/coupons' && init.method === 'POST') {
    const id = get('id')!;
    if (await practiceGet(c, id))
      return ok(
        {
          error: {
            type: 'invalid_request_error',
            code: 'resource_already_exists',
            message: 'Coupon already exists.',
          },
        },
        400,
      );
    const s = {
      id,
      object: 'coupon',
      amount_off: Number(get('amount_off')),
      duration: get('duration'),
      max_redemptions: Number(get('max_redemptions')),
      times_redeemed: 0,
    };
    await keep(c, id, 'coupon', s);
    return ok(s);
  }
  const cut = /^\/v1\/coupons\/(\w+)$/.exec(path)?.[1];
  if (cut && init.method === 'DELETE')
    return (await c.db.run(sql`delete from practice where id = ${cut} and kind = 'coupon'`))
      ? ok({ id: cut, object: 'coupon', deleted: true })
      : missing;
  if (path === '/v1/checkout/sessions' && init.method === 'POST') {
    const id = newId('cs_test');
    const price = get('metadata[price]') as PriceId;
    const n = Number(get('line_items[0][quantity]') ?? 1);
    const coupon = await couponOf(c, get('discounts[0][coupon]'));
    if (coupon === 'spent') return spent();
    const s = {
      id,
      object: 'checkout.session',
      mode: get('mode'),
      url: `${c.env.app}/practice/checkout/${id}`,
      client_reference_id: get('client_reference_id'),
      customer: get('customer'),
      customer_email: get('customer_email'),
      success_url: get('success_url'),
      cancel_url: get('cancel_url'),
      metadata: {
        owner: get('metadata[owner]'),
        user: get('metadata[user]'),
        price,
        ...(get('metadata[credit]') ? { credit: get('metadata[credit]') } : {}),
      },
      quantity: n,
      payment_status: 'unpaid',
      status: 'open',
      coupon: coupon?.id ?? null,
      total_details: { amount_discount: Math.min(coupon?.amount_off ?? 0, PRICES[price].amount * n) },
      amount_total: Math.max(0, PRICES[price].amount * n - (coupon?.amount_off ?? 0)),
      currency: 'usd',
    };
    await keep(c, id, 'session', s);
    return ok(s);
  }
  if (path === '/v1/billing_portal/sessions' && init.method === 'POST')
    return ok({
      id: newId('bps'),
      object: 'billing_portal.session',
      url: `${c.env.app}/practice/portal/${get('customer')}`,
    });
  const sub = /^\/v1\/subscriptions\/(sub_\w+)$/.exec(path)?.[1];
  if (!sub) return missing;
  const s = await practiceGet(c, sub);
  if (!s) return missing;
  if (init.method === 'GET')
    return ok({
      ...s,
      discounts: s.coupon ? [{ id: `di_${sub}`, source: { type: 'coupon', coupon: s.coupon } }] : [],
    });
  if (init.method === 'DELETE') {
    await settleAs(c, s, { status: 'canceled' }, 'customer.subscription.deleted');
    return ok(s);
  }
  const price = get('items[0][price]')?.replace(/^price_/, '');
  const ends = get('cancel_at_period_end');
  const said = Object.fromEntries(
    ['owner', 'user', 'price', 'credit'].flatMap((k) =>
      get(`metadata[${k}]`) ? [[k, get(`metadata[${k}]`)]] : [],
    ),
  );
  const coupon = await couponOf(c, get('discounts[0][coupon]'));
  if (coupon === 'spent') return spent();
  if (coupon) await keep(c, coupon.id, 'coupon', { ...coupon, times_redeemed: 1 });
  if (get('discounts') === '') delete s.coupon;
  const line = price
    ? itemOf(price as PriceId, Number(get('items[0][quantity]') ?? 1), c.now(), s.items.data[0])
    : s.items.data[0];
  await settleAs(c, s, {
    items: { data: [line] },
    metadata: { ...s.metadata, ...said },
    ...(coupon ? { coupon: coupon.id } : {}),
    ...(ends === null ? {} : { cancel_at_period_end: ends === 'true' }),
  });
  return ok(s);
}
const couponOf = async (c: Ctx, id: string | null): Promise<any> => {
  const x = id ? await practiceGet(c, id) : undefined;
  return x && x.times_redeemed >= x.max_redemptions ? 'spent' : x;
};
const spent = (): Response =>
  ok(
    { error: { type: 'invalid_request_error', code: 'coupon_expired', message: 'This coupon is used up.' } },
    400,
  );
/** The next bill of a subscription: what it costs, less a coupon that has not come off one yet. A coupon for one bill is gone after it. */
async function bill(c: Ctx, s: any): Promise<void> {
  const item = s.items.data[0];
  const full = item.price.unit_amount * item.quantity,
    off = Math.min(full, s.coupon ? ((await practiceGet(c, s.coupon))?.amount_off ?? 0) : 0);
  const bills = [
    ...((await practiceGet(c, s.customer))?.bills ?? []),
    { at: iso(c.now()), full, off, paid: full - off },
  ];
  delete s.coupon;
  await keep(c, s.id, 'subscription', s);
  await keep(c, s.customer, 'customer', { subscription: s.id, user: s.metadata.user, bills });
  await emit(c, 'invoice.paid', { customer: s.customer, subscription: s.id, amount_paid: full - off });
}
async function emit(c: Ctx, type: string, object: unknown): Promise<void> {
  const payload = JSON.stringify({
    id: newId('evt_practice'),
    object: 'event',
    type,
    api_version: API,
    created: Math.floor(c.now() / 1000),
    data: { object },
    livemode: false,
  });
  const sig = await Stripe.webhooks.generateTestHeaderStringAsync({
    payload,
    secret: webhookSecret(c),
    timestamp: Math.floor(c.now() / 1000),
  });
  await webhook(c, payload, sig);
}
/** One line of a subscription. A new rhythm of paying starts a new period, as it does at Stripe. */
function itemOf(price: PriceId, quantity: number, now: number, was?: any): any {
  const every = PRICES[price].every as 'month' | 'year';
  const same = was && was.price.recurring.interval === every;
  return {
    id: was?.id ?? newId('si'),
    quantity,
    current_period_end: same
      ? was.current_period_end
      : Math.floor(now / 1000) + (every === 'year' ? 365 : 30) * 86_400,
    price: {
      id: `price_${price}`,
      lookup_key: `forenod_${price}`,
      product: isTeam(price) ? 'forenod_team' : 'forenod_pro',
      unit_amount: PRICES[price].amount,
      recurring: { interval: every },
    },
  };
}
async function settleAs(
  c: Ctx,
  s: any,
  patch: Record<string, unknown>,
  type = 'customer.subscription.updated',
): Promise<void> {
  Object.assign(s, patch);
  await keep(c, s.id, 'subscription', s);
  await emit(c, type, s);
}
export async function practicePay(c: Ctx, id: string, u: User): Promise<string> {
  if (!practice(c)) throw new Fail(404, 'not_found');
  const s = await practiceGet(c, id);
  if (!s || s.metadata.user !== u.id) throw new Fail(404, 'not_found');
  if (s.status !== 'open') return s.success_url;
  // what was to come off has been used at another till, or was taken back: Stripe does not let this one through
  const off = await couponOf(c, s.coupon);
  if (s.coupon && (!off || off === 'spent')) return s.cancel_url;
  Object.assign(s, { status: 'complete', payment_status: 'paid' });
  if (s.mode === 'payment') {
    // paid once: no subscription, and whoever was nobody's customer stays that way, as at Stripe
    s.payment_intent = newId('pi');
    await keep(c, id, 'session', s);
    await emit(c, 'checkout.session.completed', s);
    return s.success_url;
  }
  Object.assign(s, { customer: s.customer ?? newId('cus'), subscription: newId('sub') });
  const sub: any = {
    id: s.subscription,
    object: 'subscription',
    customer: s.customer,
    status: 'active',
    metadata: s.metadata,
    cancel_at_period_end: false,
    items: { data: [itemOf(s.metadata.price, s.quantity, c.now())] },
    ...(s.coupon ? { coupon: s.coupon } : {}),
  };
  if (s.coupon) await keep(c, s.coupon, 'coupon', { ...(await practiceGet(c, s.coupon)), times_redeemed: 1 });
  await keep(c, id, 'session', s);
  await keep(c, s.customer, 'customer', { subscription: s.subscription, user: u.id });
  await settleAs(c, sub, {}, 'customer.subscription.created');
  await emit(c, 'checkout.session.completed', s);
  await bill(c, sub);
  return s.success_url;
}
export const ACTS = ['cancel', 'resume', 'month', 'fail', 'recover', 'end'] as const;
export async function practicePortal(
  c: Ctx,
  customer: string,
  u: User,
  act: (typeof ACTS)[number],
): Promise<void> {
  if (!practice(c)) throw new Fail(404, 'not_found');
  const k = await practiceGet(c, customer);
  if (!k || k.user !== u.id) throw new Fail(404, 'not_found');
  const s = await practiceGet(c, k.subscription);
  if (!s) throw new Fail(404, 'not_found');
  if (act === 'cancel' || act === 'resume') return settleAs(c, s, { cancel_at_period_end: act === 'cancel' });
  if (act === 'month') {
    // the period is over: the next bill, or the end for whoever has cancelled
    if (s.cancel_at_period_end)
      return settleAs(c, s, { status: 'canceled' }, 'customer.subscription.deleted');
    const i = s.items.data[0];
    i.current_period_end += (i.price.recurring.interval === 'year' ? 365 : 30) * 86_400;
    await bill(c, s);
    return settleAs(c, s, {});
  }
  if (act === 'fail') {
    await emit(c, 'invoice.payment_failed', { customer, subscription: s.id });
    return settleAs(c, s, { status: 'past_due' });
  }
  if (act === 'recover') {
    await emit(c, 'invoice.paid', { customer, subscription: s.id });
    return settleAs(c, s, { status: 'active' });
  }
  return settleAs(c, s, { status: 'canceled' }, 'customer.subscription.deleted');
}
