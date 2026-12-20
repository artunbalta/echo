import { afterAll, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { billing } from '../src/index.ts';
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
    expect((await w.req('/billing/change', { cookie, body: { price: 'team_month' } })).json.error).toBe(
      'no_team',
    );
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

  it('Pro becomes Team without a second subscription, and seats go up and down but never below the people', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await pay(w, boss, { price: 'pro_month' });
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    expect(
      (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_month', seats: 4 } })).json.url,
    ).toContain('/app/billing?done=1');
    expect(await plan(w, boss)).toMatchObject({ name: 'team', seats: 4 });
    expect(await subs(w)).toHaveLength(1);
    expect(await w.c.db.all(sql`select plan, subscription from plans where owner like 'usr_%'`)).toEqual([
      { plan: 'free', subscription: null },
    ]);
    for (const who of ['b', 'c', 'd']) await hire(w, boss, `${who}@acme.dev`);
    expect(
      (await w.req('/team/invites', { cookie: boss, body: { emails: ['e@acme.dev'] } })).json.error,
    ).toBe('seats');
    const b = (await w.req('/billing', { cookie: boss })).json;
    expect(b.change).toEqual({ seats: 4, taken: 4 });
    expect((await w.req('/billing/change', { cookie: boss, body: { seats: 3 } })).json.error).toBe(
      'seats_taken',
    );
    expect((await w.req('/billing/change', { cookie: boss, body: { seats: 6 } })).status).toBe(200);
    expect(await plan(w, boss)).toMatchObject({ name: 'team', seats: 6 });
    expect((await w.req('/billing/change', { cookie: boss, body: { price: 'pro_month' } })).json.error).toBe(
      'is_team',
    );
    expect(
      (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_year' } })).json.error,
    ).toBe('already_team');
    expect((await w.req('/billing/change', { cookie: boss, body: { price: 'team_year' } })).status).toBe(200);
    expect(await plan(w, boss)).toMatchObject({ name: 'team', seats: 6, cycle: 'year' });
  });

  it('somebody whose team pays can let their own Pro run out', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    await pay(w, boss, { price: 'team_month', seats: 3 });
    const dev = await w.signIn('dev@acme.dev');
    await pay(w, dev, { price: 'pro_month' });
    await hire(w, boss, 'dev@acme.dev');
    let b = (await w.req('/billing', { cookie: dev })).json;
    expect(b).toMatchObject({ plan: { name: 'team' }, change: null, own: { ends: false } });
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
    await pay(w, boss, { price: 'team_month', seats: 3 });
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
    await pay(w, await w.signIn('dev@acme.dev'), { price: 'team_month', seats: 3 }); // the new owner takes it over with their own card
    w.clock.t += 31 * DAY;
    expect(await subs(w)).toHaveLength(2);
  });

  it('only the owner hands a team over, and then may leave', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    await pay(w, boss, { price: 'team_month', seats: 3 });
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
