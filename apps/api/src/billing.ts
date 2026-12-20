import Stripe from 'stripe';
import { json, sql } from '@forenod/db';
import { newId, shaHex, utf8ToBytes } from '@forenod/record';
import { Fail, iso, type Ctx } from './env.ts';
import { FOUNDING_SEATS, PRICES, planOf, savePlan, type PlanName, type PriceId } from './plans.ts';
import { post } from './email.ts';
import type { User } from './account.ts';
import { track } from './analytics.ts';

export const priceInfo = (p: PriceId) => PRICES[p];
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
  if (product === 'forenod_team') return `team_${every}`;
  if (product === 'forenod_pro')
    return bought === 'founding' && every === 'month' ? 'founding' : `pro_${every}`;
  return bought && bought in PRICES ? (bought as PriceId) : undefined;
}
const planFor = (p: string | undefined): PlanName => (p?.startsWith('team') ? 'team' : 'pro');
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
/** Seats that are spoken for: the people in the team and the invitations still open. */
export const seatsTaken = async (c: Ctx, org: string): Promise<number> =>
  (await c.db.one(
    sql`select (select count(*)::int from org_members where org_id = ${org}) + (select count(*)::int from org_invites where org_id = ${org} and used_at is null and expires_at > ${iso(c.now())}) as n`,
  ))!.n;
export async function foundingLeft(c: Ctx): Promise<number> {
  return Math.max(
    0,
    FOUNDING_SEATS - (await c.db.one(sql`select count(*)::int as n from plans where founding`))!.n,
  );
}

export async function checkout(
  c: Ctx,
  u: User,
  o: { price: PriceId; seats?: number },
): Promise<{ url: string }> {
  if (u.anonymous || !u.email) throw new Fail(401, 'sign_in');
  const team = o.price.startsWith('team');
  const plan = await planOf(c.db, c, u.id);
  let owner = u.id;
  let seats = 1;
  if (team) {
    seats = Math.max(3, Math.min(500, Math.floor(o.seats ?? 3)));
    const org = await teamRun(c, u.id);
    if (!org) throw new Fail(409, 'no_team', 'Name your team first.');
    owner = org.id;
    if (live(await planRow(c, org.id)))
      throw new Fail(409, 'already_team', 'Your team has a plan. Change it on the billing page.');
    if (live(await planRow(c, u.id))) {
      await change(c, u, { price: o.price, seats }); // Pro becomes Team: the same subscription, not a second one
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
  const s = await stripe(c).checkout.sessions.create(
    {
      mode: 'subscription',
      line_items: [{ price: await priceOf(c, o.price), quantity: seats }],
      client_reference_id: owner,
      ...(have?.customer ? { customer: have.customer } : { customer_email: u.email }),
      success_url: `${c.env.app}/app/billing?done=1`,
      cancel_url: `${c.env.app}/app/billing`,
      metadata: { owner, user: u.id, price: o.price },
      subscription_data: { metadata: { owner, user: u.id, price: o.price } },
      ...(practice(c) ? {} : ({ managed_payments: { enabled: true } } as any)),
    },
    { idempotencyKey: newId('idem') },
  );
  await track(c, 'checkout_started', { user: u.id, props: { price: o.price } });
  if (!s.url) throw new Fail(502, 'no_url');
  return { url: s.url };
}

/** Monthly or yearly, more or fewer people, or Pro turned into Team. There is one subscription and it changes; a second one is never made. Stripe puts the difference on the next bill. */
export async function change(c: Ctx, u: User, o: { price?: PriceId; seats?: number }): Promise<{ ok: true }> {
  const org = await teamRun(c, u.id);
  const teams = org ? await planRow(c, org.id) : undefined;
  const mine = await planRow(c, u.id);
  const now = live(teams) ? teams : live(mine) ? mine : undefined;
  if (!now) throw new Fail(409, 'no_customer', 'There is no subscription to change.');
  const s = await stripe(c).subscriptions.retrieve(now.subscription);
  const item = s.items.data[0]!;
  const was = priceId(c, item.price, s.metadata.price);
  const want = o.price ?? was;
  if (!want || (want === 'founding' && was !== 'founding'))
    throw new Fail(
      403,
      'founding_over',
      'The founding price is for the first five hundred people on the list.',
    );
  const team = want.startsWith('team');
  if (now === teams && !team)
    throw new Fail(409, 'is_team', 'A team plan ends by cancelling it. Pro can be taken after that.');
  if (team && !org) throw new Fail(409, 'no_team', 'Name your team first.');
  const taken = team ? await seatsTaken(c, org.id) : 1;
  const seats = team
    ? Math.max(3, Math.min(500, Math.floor(o.seats ?? Math.max(item.quantity ?? 3, taken))))
    : 1;
  if (seats < taken) throw new Fail(409, 'seats_taken', `${taken} seats are in use. Remove somebody first.`);
  const out = await stripe(c).subscriptions.update(s.id, {
    items: [{ id: item.id, price: await priceOf(c, want), quantity: seats }],
    metadata: { owner: team ? org.id : u.id, user: u.id, price: want },
    proration_behavior: 'create_prorations',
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
    /** what this person can change here, without going to Stripe */
    change: runs
      ? { seats: plan.seats ?? 3, taken: await seatsTaken(c, plan.org!.id) }
      : plan.name === 'pro' && live(own)
        ? { seats: null, taken: null }
        : null,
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
  if (s.status === 'incomplete' || (ended && was?.subscription && was.subscription !== s.id)) return;
  const it = s.items?.data?.[0];
  const price = priceId(c, it?.price, s.metadata?.price);
  await savePlan(c.db, owner, {
    plan: ended ? 'free' : planFor(price),
    status: bad ? 'past_due' : ended ? 'canceled' : s.status,
    cycle: it?.price?.recurring?.interval ?? null,
    seats: it?.quantity ?? null,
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
      await savePlan(c.db, owner, {
        plan: planFor(o.metadata?.price),
        status: 'active',
        cycle: o.metadata?.price?.endsWith('year') ? 'year' : 'month',
        customer: idOf(o.customer),
        subscription: idOf(o.subscription),
        founding: o.metadata?.price === 'founding',
      });
      await track(c, 'subscription_active', { user: o.metadata?.user, props: { price: o.metadata?.price } });
      await unpause(c, owner);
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
    case 'refund.created':
    case 'charge.refunded':
    case 'charge.dispute.created':
      await c.db.run(
        sql`insert into admin_log (id, actor, action, target) values (${newId('log')}, 'stripe', ${ev.type}, ${idOf(o.customer) ?? o.charge ?? null})`,
      );
      return;
  }
}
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
  if (path === '/v1/checkout/sessions' && init.method === 'POST') {
    const id = newId('cs_test');
    const price = get('metadata[price]') as PriceId;
    const n = Number(get('line_items[0][quantity]') ?? 1);
    const s = {
      id,
      object: 'checkout.session',
      mode: 'subscription',
      url: `${c.env.app}/practice/checkout/${id}`,
      client_reference_id: get('client_reference_id'),
      customer: get('customer'),
      customer_email: get('customer_email'),
      success_url: get('success_url'),
      cancel_url: get('cancel_url'),
      metadata: { owner: get('metadata[owner]'), user: get('metadata[user]'), price },
      quantity: n,
      payment_status: 'unpaid',
      status: 'open',
      amount_total: PRICES[price].amount * n,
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
  if (init.method === 'GET') return ok(s);
  if (init.method === 'DELETE') {
    await settleAs(c, s, { status: 'canceled' }, 'customer.subscription.deleted');
    return ok(s);
  }
  const price = get('items[0][price]')?.replace(/^price_/, '');
  const ends = get('cancel_at_period_end');
  const said = Object.fromEntries(
    ['owner', 'user', 'price'].flatMap((k) => (get(`metadata[${k}]`) ? [[k, get(`metadata[${k}]`)]] : [])),
  );
  const line = price
    ? itemOf(price as PriceId, Number(get('items[0][quantity]') ?? 1), c.now(), s.items.data[0])
    : s.items.data[0];
  await settleAs(c, s, {
    items: { data: [line] },
    metadata: { ...s.metadata, ...said },
    ...(ends === null ? {} : { cancel_at_period_end: ends === 'true' }),
  });
  return ok(s);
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
  const every = PRICES[price].every;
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
      product: price.startsWith('team') ? 'forenod_team' : 'forenod_pro',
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
  if (s.status === 'open') {
    Object.assign(s, {
      status: 'complete',
      payment_status: 'paid',
      customer: s.customer ?? newId('cus'),
      subscription: newId('sub'),
    });
    const sub = {
      id: s.subscription,
      object: 'subscription',
      customer: s.customer,
      status: 'active',
      metadata: s.metadata,
      cancel_at_period_end: false,
      items: { data: [itemOf(s.metadata.price, s.quantity, c.now())] },
    };
    await keep(c, id, 'session', s);
    await keep(c, s.customer, 'customer', { subscription: s.subscription, user: u.id });
    await settleAs(c, sub, {}, 'customer.subscription.created');
    await emit(c, 'checkout.session.completed', s);
    await emit(c, 'invoice.paid', { customer: s.customer, subscription: s.subscription });
  }
  return s.success_url;
}
export async function practicePortal(
  c: Ctx,
  customer: string,
  u: User,
  act: 'cancel' | 'resume' | 'fail' | 'recover' | 'end',
): Promise<void> {
  if (!practice(c)) throw new Fail(404, 'not_found');
  const k = await practiceGet(c, customer);
  if (!k || k.user !== u.id) throw new Fail(404, 'not_found');
  const s = await practiceGet(c, k.subscription);
  if (!s) throw new Fail(404, 'not_found');
  if (act === 'cancel' || act === 'resume') return settleAs(c, s, { cancel_at_period_end: act === 'cancel' });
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
