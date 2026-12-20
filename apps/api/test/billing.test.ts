import Stripe from 'stripe';
import { afterAll, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { newId } from '@forenod/record';
import { PRICES, SIZES, billing, firstMonth, fits, tick } from '../src/index.ts';
import { DAY, world, type World } from './help.ts';

const open: World[] = [];
const make = async (): Promise<World> => {
  const w = await world();
  open.push(w);
  return w;
};
afterAll(async () => {
  for (const w of open) await w.done();
});
const pay = async (w: World, cookie: string, body: object): Promise<void> => {
  const r = await w.req('/billing/checkout', { cookie, body });
  expect(r.json.url, r.text).toContain('/practice/checkout/');
  await w.req(`/practice/checkout/${r.json.url.split('/').pop()}`, { cookie, body: {} });
};
const plan = async (w: World, cookie: string) => (await w.req('/entitlements', { cookie })).json;
const subs = async (w: World) =>
  (await w.c.db.all(sql`select data from practice where kind = 'subscription'`)).map((r) => r.data);
const hire = async (w: World, boss: string, email: string): Promise<string> => {
  const links = (await w.req('/team/invites', { cookie: boss, body: { emails: [email] } })).json.links;
  const cookie = await w.signIn(email);
  expect(
    (await w.req('/team/join', { cookie, body: { token: new URL(links[0]).searchParams.get('t') } })).status,
  ).toBe(200);
  return cookie;
};

/** So many more people in the team, without the mail. */
const crowd = async (w: World, boss: string, n: number): Promise<void> => {
  const org = (await w.req('/team', { cookie: boss })).json.id;
  for (let i = 0; i < n; i++) {
    const id = newId('usr');
    await w.c.db.run(sql`insert into users (id, pub, email) values (${id}, ${id}, ${`${id}@acme.dev`})`);
    await w.c.db.run(sql`insert into org_members (org_id, user_id) values (${org}, ${id})`);
  }
};
/** An event as Stripe would send it, signed as Stripe signs. */
const said = async (w: World, type: string, object: object): Promise<void> => {
  const payload = JSON.stringify({ id: newId('evt'), object: 'event', type, data: { object } });
  const timestamp = Math.floor(w.clock.t / 1000);
  const secret = billing.webhookSecret(w.c);
  const sig = await Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret, timestamp });
  await billing.webhook(w.c, payload, sig);
};
/** What each bill came to, in cents, in the order they came. */
const billed = async (w: World): Promise<number[]> =>
  (await w.c.db.all(sql`select data from practice where kind = 'customer'`)).flatMap((r) =>
    (r.data.bills ?? []).map((b: any) => b.paid),
  );

describe('what it costs', () => {
  it('is what was decided, and a team pays for its size and not for each person', () => {
    expect(
      Object.fromEntries(Object.entries(PRICES).map(([k, p]) => [k, [p.amount / 100, p.every]])),
    ).toEqual({
      pro_month: [15, 'month'],
      pro_year: [144, 'year'],
      founding: [9, 'month'],
      team_10: [490, 'month'],
      team_25: [990, 'month'],
      team_75: [2500, 'month'],
      team_trial: [500, 'once'],
    });
    expect([1, 10, 11, 25, 26, 75, 76].map((n) => fits(n)?.price ?? null)).toEqual([
      'team_10',
      'team_10',
      'team_25',
      'team_25',
      'team_75',
      'team_75',
      null,
    ]);
    expect(SIZES.map((z) => firstMonth(z.price))).toEqual([0, 49_000, 200_000]);
  });
});

describe('a team that grows', () => {
  it('past its size cuts nobody off: whoever runs it is told by how many, and which size would hold them', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    const team = async () => (await w.req('/billing', { cookie: boss })).json.team;
    expect(await team()).toEqual({
      people: 1,
      coming: 0,
      size: null,
      over: 0,
      next: 'team_10',
      credit: 0,
      trial: true,
    });
    await pay(w, boss, { price: 'team_10' });
    expect(await team()).toMatchObject({ people: 1, size: 10, over: 0, next: null, trial: false });
    await crowd(w, boss, 8);
    // the tenth and the eleventh: the second is over, is said to be, and comes in all the same
    const inv = (
      await w.req('/team/invites', { cookie: boss, body: { emails: ['j@acme.dev', 'k@acme.dev'] } })
    ).json;
    expect(inv).toMatchObject({ sent: 2, over: 1 });
    for (const [i, e] of ['j@acme.dev', 'k@acme.dev'].entries()) {
      const cookie = await w.signIn(e);
      const token = new URL(inv.links[i]).searchParams.get('t');
      expect((await w.req('/team/join', { cookie, body: { token } })).status).toBe(200);
      expect(await plan(w, cookie)).toMatchObject({ name: 'team', size: 10, limits: { grants: null } });
    }
    expect(await team()).toMatchObject({ people: 11, size: 10, over: 1, next: 'team_25' });
    expect((await subs(w))[0].items.data[0].price.lookup_key).toBe('forenod_team_10');
    expect((await w.req('/billing/change', { cookie: boss, body: { price: 'team_25' } })).status).toBe(200);
    expect(await team()).toMatchObject({ people: 11, size: 25, over: 0, next: null });
  });
  it('is three people without a plan, and seventy-five with one', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    const invite = async (n: number) =>
      (
        await w.req('/team/invites', {
          cookie: boss,
          body: { emails: Array.from({ length: n }, (_, i) => `p${i}@acme.dev`) },
        })
      ).json;
    const no = await invite(3);
    expect(no.error).toBe('seats');
    expect(no.message).toMatch(/up to 3 people/);
    await pay(w, boss, { price: 'team_25' });
    await crowd(w, boss, 40);
    expect(await invite(35)).toMatchObject({ error: 'team_full' });
    expect(await invite(34)).toMatchObject({ sent: 34, over: 50 });
    const r = (await w.req('/billing', { cookie: boss })).json.team;
    expect(r).toMatchObject({ people: 41, over: 16, next: 'team_75' });
  });
  it('keeps a plan from before there were sizes, and reads it as the size that holds it', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    const org = (await w.req('/team', { cookie: boss, body: { name: 'Acme' } })).json.id;
    for (const [seats, size] of [
      [3, 10],
      [12, 25],
      [40, 75],
      [300, 75],
      [null, 10],
    ] as const) {
      await w.c.db.run(
        sql`insert into plans (owner, plan, status, cycle, seats) values (${org}, 'team', 'active', 'year', ${seats}) on conflict (owner) do update set seats = excluded.seats`,
      );
      expect(await plan(w, boss)).toMatchObject({ name: 'team', size, cycle: 'year' });
    }
  });
});

describe('thirty days to try it', () => {
  const start = async (w: World) => {
    const boss = await w.signIn('boss@acme.dev');
    const org = (await w.req('/team', { cookie: boss, body: { name: 'Acme' } })).json.id as string;
    await pay(w, boss, { price: 'team_trial' });
    return { boss, org };
  };
  it('are paid once, hold twenty-five, say when they end, and end by themselves', async () => {
    const w = await make();
    const { org } = await start(w);
    let boss = await w.signIn('boss@acme.dev');
    const ends = new Date(w.clock.t + 30 * DAY).toISOString();
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 25, trial: { ends }, cycle: 'once' });
    expect((await w.req('/me', { cookie: boss })).json.plan).toMatchObject({ size: 25, trial: { ends } });
    expect((await w.req('/billing', { cookie: boss })).json).toMatchObject({
      change: false,
      manage: false,
      team: { credit: 50_000, trial: false, size: 25 },
    });
    expect(await subs(w)).toEqual([]);
    // the letter comes once, five days before
    w.clock.t += 24 * DAY;
    await tick(w.c);
    expect(await w.c.db.all(sql`select 1 from outbox where kind = 'trial'`)).toEqual([]);
    w.clock.t += 2 * DAY;
    await tick(w.c);
    w.clock.t += DAY;
    await tick(w.c);
    const mail = await w.c.db.all(sql`select recipient, subject, body from outbox where kind = 'trial'`);
    expect(mail).toHaveLength(1);
    expect(mail[0]!.recipient).toBe('boss@acme.dev');
    expect(mail[0]!.body).toMatch(/nothing more is charged/);
    expect(mail[0]!.body).toMatch(/Up to 10 people\D+0\D+490/);
    // on the day it is over, even before anything has gone round to say so
    w.clock.t += 3 * DAY;
    boss = await w.signIn('boss@acme.dev');
    expect(await plan(w, boss)).toMatchObject({ name: 'free', size: null, trial: null });
    expect((await w.c.db.one(sql`select plan from plans where owner = ${org}`))!.plan).toBe('team');
    await tick(w.c);
    expect(await w.c.db.one(sql`select plan, status, credit from plans where owner = ${org}`)).toEqual({
      plan: 'free',
      status: 'canceled',
      credit: 50_000,
    });
    expect(await billed(w)).toEqual([]);
  });
  it('come off the first month and only off that one: on the smallest size it is free, and the last ten dollars are not carried over', async () => {
    const w = await make();
    const { boss, org } = await start(w);
    const r = (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_10' } })).json;
    const id = r.url.split('/').pop();
    expect(await billing.practiceGet(w.c, id)).toMatchObject({
      amount_total: 0,
      total_details: { amount_discount: 49_000 },
    });
    // a till that was left half way has used nothing
    expect((await w.req('/billing', { cookie: boss })).json.team.credit).toBe(50_000);
    await pay(w, boss, { price: 'team_10' });
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 10, trial: null, ending: false });
    expect((await w.req('/billing', { cookie: boss })).json.team.credit).toBe(0);
    const [s] = await subs(w);
    for (let i = 0; i < 2; i++)
      await w.req(`/practice/portal/${s.customer}`, { cookie: boss, body: { act: 'month' } });
    expect(await billed(w)).toEqual([0, 49_000, 49_000]);
    // the till that is still open cannot take it off a second time
    expect(
      (
        await billing
          .stripe(w.c)
          .coupons.create({ id: `trial_${org}`, duration: 'once' })
          .catch((e) => e)
      ).code,
    ).toBe('resource_already_exists');
    await w.req(`/practice/portal/${s.customer}`, { cookie: boss, body: { act: 'end' } });
    expect(await plan(w, boss)).toMatchObject({ name: 'free' });
    await pay(w, boss, { price: 'team_25' });
    expect((await billed(w)).at(-1)).toBe(99_000);
  });
  it('on a bigger size leave the rest to pay, after the thirty days as well as during them', async () => {
    const w = await make();
    await start(w);
    w.clock.t += 45 * DAY;
    await tick(w.c);
    const boss = await w.signIn('boss@acme.dev');
    expect((await w.req('/billing', { cookie: boss })).json.team).toMatchObject({
      size: null,
      credit: 50_000,
    });
    await pay(w, boss, { price: 'team_25' });
    const [s] = await subs(w);
    await w.req(`/practice/portal/${s.customer}`, { cookie: boss, body: { act: 'month' } });
    expect(await billed(w)).toEqual([49_000, 99_000]);
  });
  it('come off as well when whoever runs the team turns their own Pro into it', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await pay(w, boss, { price: 'pro_month' });
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    await pay(w, boss, { price: 'team_trial' });
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 25 });
    expect((await w.req('/billing', { cookie: boss })).json.own).toMatchObject({ ends: false });
    expect(
      (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_25' } })).json.url,
    ).toContain('?done=1');
    const all = await subs(w);
    expect(all).toHaveLength(1);
    await w.req(`/practice/portal/${all[0].customer}`, { cookie: boss, body: { act: 'month' } });
    expect(await billed(w)).toEqual([1500, 49_000]);
    expect((await w.req('/billing', { cookie: boss })).json.team).toMatchObject({ credit: 0, size: 25 });
  });
  it('are for a team once, and not for one that has paid before', async () => {
    const w = await make();
    const { boss } = await start(w);
    const again = async () =>
      (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_trial' } })).json.error;
    expect(await again()).toBe('trial_used');
    const two = await w.signIn('boss@other.dev');
    expect(
      (await w.req('/billing/checkout', { cookie: two, body: { price: 'team_trial' } })).json.error,
    ).toBe('no_team');
    await w.req('/team', { cookie: two, body: { name: 'Other' } });
    await pay(w, two, { price: 'team_10' });
    const cus = (await subs(w))[0].customer;
    await w.req(`/practice/portal/${cus}`, { cookie: two, body: { act: 'end' } });
    expect(
      (await w.req('/billing/checkout', { cookie: two, body: { price: 'team_trial' } })).json.error,
    ).toBe('trial_used');
  });
  it('are over, and take nothing off a month, when the money goes back', async () => {
    const w = await make();
    const { boss, org } = await start(w);
    const pi = (await w.c.db.one(sql`select trial_payment from plans where owner = ${org}`))!.trial_payment;
    expect(pi).toMatch(/^pi_/);
    await said(w, 'charge.refunded', {
      object: 'charge',
      payment_intent: 'pi_somebody_else',
      refunded: true,
    });
    expect(await plan(w, boss)).toMatchObject({ name: 'team' });
    // a part of it given back is for a person to look at
    await said(w, 'charge.refunded', { object: 'charge', payment_intent: pi, refunded: false });
    expect(await plan(w, boss)).toMatchObject({ name: 'team' });
    await said(w, 'charge.refunded', { object: 'charge', payment_intent: pi, refunded: true });
    expect(await plan(w, boss)).toMatchObject({ name: 'free', size: null });
    expect((await w.req('/billing', { cookie: boss })).json.team).toMatchObject({ credit: 0, trial: false });
    expect(await w.c.db.all(sql`select 1 from admin_log where action = 'charge.refunded'`)).toHaveLength(3);
  });
  it('paid twice from two windows are one trial, and somebody is told to give the second back', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    const open = async () =>
      (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_trial' } })).json.url
        .split('/')
        .pop();
    const [a, b] = [await open(), await open()];
    for (const id of [a, b]) await w.req(`/practice/checkout/${id}`, { cookie: boss, body: {} });
    const p = (await w.c.db.one(sql`select credit, period_end from plans where cycle = 'once'`))!;
    expect(p.credit).toBe(50_000);
    expect(new Date(p.period_end).getTime()).toBe(w.clock.t + 30 * DAY);
    expect(await w.c.db.all(sql`select 1 from admin_log where action = 'trial.paid_twice'`)).toHaveLength(1);
  });
});

describe('changing a plan', () => {
  it('monthly to yearly is the same subscription, and the plan follows the price', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    expect((await w.req('/billing/change', { cookie, body: { price: 'pro_year' } })).json.error).toBe(
      'no_customer',
    );
    await pay(w, cookie, { price: 'pro_month' });
    expect((await w.req('/billing/change', { cookie, body: { price: 'pro_year' } })).status).toBe(200);
    expect(await plan(w, cookie)).toMatchObject({ name: 'pro', cycle: 'year' });
    expect(await subs(w)).toHaveLength(1);
    expect((await w.req('/billing/change', { cookie, body: { price: 'founding' } })).json.error).toBe(
      'founding_over',
    );
    expect((await w.req('/billing/change', { cookie, body: { price: 'team_10' } })).json.error).toBe(
      'no_team',
    );
    expect((await w.req('/billing/change', { cookie, body: { price: 'team_trial' } })).json.error).toBe(
      'trial_used',
    );
    // what was sold for each person is gone, and so is a number of chairs
    for (const price of ['team_month', 'team_year'])
      expect((await w.req('/billing/checkout', { cookie, body: { price } })).status).toBe(400);
  });

  it('a change made on Stripe’s own page counts, whatever was bought first', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    await pay(w, cookie, { price: 'pro_month' });
    const [s] = await subs(w);
    expect(s.metadata.price).toBe('pro_month');
    const year = {
      ...s,
      items: {
        data: [
          {
            ...s.items.data[0],
            price: {
              id: 'price_x',
              lookup_key: null,
              product: 'forenod_pro',
              recurring: { interval: 'year' },
            },
          },
        ],
      },
    };
    await w.c.db.run(sql`update practice set data = ${JSON.stringify(year)}::jsonb where id = ${s.id}`);
    await w.req(`/practice/portal/${s.customer}`, { cookie, body: { act: 'cancel' } });
    expect(await plan(w, cookie)).toMatchObject({ name: 'pro', cycle: 'year', ending: true });
  });

  it('Pro becomes Team without a second subscription, and a size can be changed for another that holds the people', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await pay(w, boss, { price: 'pro_month' });
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    expect(
      (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_10' } })).json.url,
    ).toContain('/app/billing?done=1');
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 10, trial: null });
    expect(await subs(w)).toHaveLength(1);
    expect(await w.c.db.all(sql`select plan, subscription from plans where owner like 'usr_%'`)).toEqual([
      { plan: 'free', subscription: null },
    ]);
    expect((await w.req('/billing/change', { cookie: boss, body: { price: 'pro_month' } })).json.error).toBe(
      'is_team',
    );
    expect((await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_25' } })).json.error).toBe(
      'already_team',
    );
    expect((await w.req('/billing/change', { cookie: boss, body: { price: 'team_25' } })).status).toBe(200);
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 25, cycle: 'month' });
    await crowd(w, boss, 11);
    const no = (await w.req('/billing/change', { cookie: boss, body: { price: 'team_10' } })).json;
    expect(no.error).toBe('too_small');
    expect(no.message).toMatch(/12 people in your team.*up to 10.*up to 25/);
    expect(await subs(w)).toHaveLength(1);
  });

  it('somebody whose team pays can let their own Pro run out', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    await pay(w, boss, { price: 'team_10' });
    const dev = await w.signIn('dev@acme.dev');
    await pay(w, dev, { price: 'pro_month' });
    await hire(w, boss, 'dev@acme.dev');
    let b = (await w.req('/billing', { cookie: dev })).json;
    expect(b).toMatchObject({ plan: { name: 'team' }, change: false, team: null, own: { ends: false } });
    expect((await w.req('/billing/end-own', { cookie: dev, body: {} })).status).toBe(200);
    b = (await w.req('/billing', { cookie: dev })).json;
    expect(b.own.ends).toBe(true);
    expect((await w.req('/billing', { cookie: boss })).json.own).toBeNull();
  });

  it('an old subscription that ends does not take the new one with it', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    await pay(w, cookie, { price: 'pro_month' });
    const [old] = await subs(w);
    await w.req(`/practice/portal/${old.customer}`, { cookie, body: { act: 'end' } });
    expect(await plan(w, cookie)).toMatchObject({ name: 'free' });
    await pay(w, cookie, { price: 'pro_year' });
    await w.c.db.run(
      sql`update practice set data = ${JSON.stringify({ subscription: old.id, user: (await w.req('/me', { cookie })).json.user.id })}::jsonb where id = ${old.customer}`,
    );
    await w.req(`/practice/portal/${old.customer}`, { cookie, body: { act: 'end' } });
    expect(await plan(w, cookie)).toMatchObject({ name: 'pro', cycle: 'year' });
  });
});

describe('leaving while paying', () => {
  it('a deleted account stops paying', async () => {
    const w = await make();
    const cookie = await w.signIn('gone@example.com');
    await pay(w, cookie, { price: 'pro_month' });
    expect(
      (await w.req('/me', { method: 'DELETE', cookie, body: { sure: 'delete everything' } })).status,
    ).toBe(200);
    expect((await subs(w)).map((s) => s.status)).toEqual(['canceled']);
    expect(await w.c.db.all(sql`select 1 from users where not anonymous`)).toEqual([]);
  });

  it('nothing is deleted while Stripe cannot be told', async () => {
    const w = await make();
    const cookie = await w.signIn('gone@example.com');
    await pay(w, cookie, { price: 'pro_month' });
    const s = billing.stripe(w.c);
    const was = s.subscriptions.cancel;
    s.subscriptions.cancel = (async () => {
      throw new Error('no network');
    }) as any;
    const r = await w.req('/me', { method: 'DELETE', cookie, body: { sure: 'delete everything' } });
    s.subscriptions.cancel = was;
    expect(r.json.error).toBe('stripe_busy');
    expect((await w.req('/me', { cookie })).status).toBe(200);
  });

  it('a team outlives its owner: it passes on, keeps what was paid for, and takes no more money from them', async () => {
    const w = await make();
    let boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    await pay(w, boss, { price: 'team_10' });
    const dev = await hire(w, boss, 'dev@acme.dev');
    boss = await w.signIn('boss@acme.dev');
    expect(
      (await w.req('/me', { method: 'DELETE', cookie: boss, body: { sure: 'delete everything' } })).status,
    ).toBe(200);
    const t = (await w.req('/team', { cookie: dev })).json;
    expect(t).toMatchObject({ name: 'Acme', role: 'admin' });
    expect(t.members).toHaveLength(1);
    expect((await subs(w)).map((s) => [s.status, s.cancel_at_period_end])).toEqual([['active', true]]);
    const b = (await w.req('/billing', { cookie: dev })).json;
    expect(b).toMatchObject({ plan: { name: 'team', ending: true }, manage: false });
    expect((await w.req('/billing/portal', { cookie: dev, body: {} })).json.error).toBe('no_customer');
    expect(await w.c.db.all(sql`select recipient, subject from outbox where kind = 'team'`)).toEqual([
      { recipient: 'dev@acme.dev', subject: 'Acme is yours to run' },
    ]);
    await pay(w, await w.signIn('dev@acme.dev'), { price: 'team_10' }); // the new owner takes it over with their own card
    w.clock.t += 31 * DAY;
    expect(await subs(w)).toHaveLength(2);
  });

  it('only the owner hands a team over, and then may leave', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    await pay(w, boss, { price: 'team_10' });
    const dev = await hire(w, boss, 'dev@acme.dev');
    const id = async (cookie: string) => (await w.req('/me', { cookie })).json.user.id;
    const [b, d] = [await id(boss), await id(dev)];
    expect(
      (await w.req(`/team/members/${b}`, { method: 'PATCH', cookie: dev, body: { role: 'member' } })).json
        .error,
    ).toBe('admin_only');
    expect(
      (await w.req(`/team/members/${d}`, { method: 'PATCH', cookie: boss, body: { role: 'admin' } })).status,
    ).toBe(200);
    expect(
      (await w.req(`/team/members/${d}`, { method: 'PATCH', cookie: dev, body: { owner: true } })).json.error,
    ).toBe('owner_only');
    expect((await w.req(`/team/members/${b}`, { method: 'DELETE', cookie: boss })).json.error).toBe('owner');
    expect(
      (await w.req(`/team/members/${d}`, { method: 'PATCH', cookie: boss, body: { owner: true } })).status,
    ).toBe(200);
    expect((await w.req(`/team/members/${b}`, { method: 'DELETE', cookie: boss })).status).toBe(200);
    expect((await w.req('/team', { cookie: dev })).json).toMatchObject({ owner: d, role: 'admin' });
  });
});
