import Stripe from 'stripe';
import { afterAll, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { newId } from '@forenod/record';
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
const till = async (w: World, cookie: string, price: string): Promise<string> => {
  const r = await w.req('/billing/checkout', { cookie, body: { price } });
  expect(r.json.url, r.text).toContain('/practice/checkout/');
  return r.json.url.split('/').pop();
};
const settleTill = (w: World, cookie: string, id: string) =>
  w.req(`/practice/checkout/${id}`, { cookie, body: {} });
const pay = async (w: World, cookie: string, price: string): Promise<void> => {
  await settleTill(w, cookie, await till(w, cookie, price));
};
const plan = async (w: World, cookie: string) => (await w.req('/entitlements', { cookie })).json;
const bills = async (w: World, cookie: string) => (await w.req('/billing', { cookie })).json.team;
const subs = async (w: World) =>
  (await w.c.db.all(sql`select data from practice where kind = 'subscription'`)).map((r) => r.data);
/** What each bill came to, in cents, in the order they came. */
const billed = async (w: World): Promise<number[]> =>
  (await w.c.db.all(sql`select data from practice where kind = 'customer'`)).flatMap((r) =>
    (r.data.bills ?? []).map((b: any) => b.paid),
  );
const logged = async (w: World, action: string): Promise<number> =>
  (await w.c.db.all(sql`select 1 from admin_log where action = ${action}`)).length;
/** An event as Stripe would send it, signed as Stripe signs. The same one can be sent again. */
const event = async (w: World, type: string, object: object, id = newId('evt')) => {
  const payload = JSON.stringify({ id, object: 'event', type, data: { object } });
  const timestamp = Math.floor(w.clock.t / 1000);
  const secret = billing.webhookSecret(w.c);
  const sig = await Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret, timestamp });
  return { payload, sig, send: () => billing.webhook(w.c, payload, sig) };
};
const said = async (w: World, type: string, object: object, id?: string) =>
  (await event(w, type, object, id)).send();
const tried = async (w: World) => {
  const boss = await w.signIn('boss@acme.dev');
  const org = (await w.req('/team', { cookie: boss, body: { name: 'Acme' } })).json.id as string;
  await pay(w, boss, 'team_trial');
  return { boss, org };
};

describe('a trial and what comes after it', () => {
  it('goes on, and keeps what it is worth, when the bank refuses the first month', async () => {
    const w = await make();
    const { boss, org } = await tried(w);
    w.clock.t += 5 * DAY;
    // the first payment was never confirmed, so Stripe closes that subscription after a day. It has not cost anybody anything
    await said(w, 'customer.subscription.updated', {
      id: 'sub_refused',
      object: 'subscription',
      customer: 'cus_refused',
      status: 'incomplete_expired',
      metadata: { owner: org, price: 'team_25', credit: '50000' },
      items: {
        data: [{ quantity: 1, price: { lookup_key: 'forenod_team_25', recurring: { interval: 'month' } } }],
      },
    });
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 25, cycle: 'once' });
    expect(await bills(w, boss)).toMatchObject({ credit: 50_000 });
  });
  it('and can be taken off at the next till, when the refused one had used the coupon', async () => {
    const w = await make();
    const { boss, org } = await tried(w);
    await till(w, boss, 'team_25');
    await w.c.db.run(
      sql`update practice set data = jsonb_set(data, '{times_redeemed}', '1') where id = ${`trial_${org}`}`,
    );
    await said(w, 'customer.subscription.updated', {
      id: 'sub_refused',
      object: 'subscription',
      status: 'incomplete_expired',
      metadata: { owner: org, price: 'team_25', credit: '50000' },
    });
    await pay(w, boss, 'team_25');
    expect(await billed(w)).toEqual([49_000]);
  });
  it('is not called paid twice when the same payment is told of again', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    const org = (await w.req('/team', { cookie: boss })).json.id;
    const e = await event(w, 'checkout.session.completed', {
      object: 'checkout.session',
      client_reference_id: org,
      payment_status: 'paid',
      payment_intent: 'pi_once',
      metadata: { owner: org, price: 'team_trial' },
    });
    const send = w.c.bus.send.bind(w.c.bus);
    w.c.bus.send = (() => {
      throw new Error('the line broke');
    }) as any;
    await expect(e.send()).rejects.toThrow('the line broke');
    w.c.bus.send = send as any;
    await e.send(); // Stripe sends it again
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 25 });
    expect(await logged(w, 'trial.paid_twice')).toBe(0);
  });
  it('takes nothing off once the money has gone back: not at a till that was open already', async () => {
    const w = await make();
    const { boss, org } = await tried(w);
    const id = await till(w, boss, 'team_10');
    const pi = (await w.c.db.one(sql`select trial_payment from plans where owner = ${org}`))!.trial_payment;
    await said(w, 'charge.refunded', { object: 'charge', payment_intent: pi, refunded: true });
    await settleTill(w, boss, id);
    expect(await plan(w, boss)).toMatchObject({ name: 'free' });
    await pay(w, boss, 'team_10');
    expect(await billed(w)).toEqual([49_000]);
  });
  it('nor when the bank has taken it back: one that only asks has taken nothing yet', async () => {
    const w = await make();
    const { boss, org } = await tried(w);
    const id = await till(w, boss, 'team_10');
    const pi = (await w.c.db.one(sql`select trial_payment from plans where owner = ${org}`))!.trial_payment;
    const dispute = { object: 'dispute', charge: 'ch_trial', payment_intent: pi };
    await said(w, 'charge.dispute.created', { ...dispute, status: 'warning_needs_response' });
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 25, cycle: 'once' });
    expect(await bills(w, boss)).toMatchObject({ credit: 50_000 });
    // it has asked, and takes it now
    await said(w, 'charge.dispute.funds_withdrawn', { ...dispute, status: 'needs_response' });
    expect(await plan(w, boss)).toMatchObject({ name: 'free' });
    await settleTill(w, boss, id);
    expect(await plan(w, boss)).toMatchObject({ name: 'free' });
    await pay(w, boss, 'team_10');
    expect(await billed(w)).toEqual([49_000]);
    expect(await logged(w, 'charge.dispute.created')).toBe(1);
  });
  it('nor when it takes it without asking', async () => {
    const w = await make();
    const { boss, org } = await tried(w);
    const pi = (await w.c.db.one(sql`select trial_payment from plans where owner = ${org}`))!.trial_payment;
    await said(w, 'charge.dispute.created', {
      object: 'dispute',
      charge: 'ch_trial',
      payment_intent: pi,
      status: 'needs_response',
    });
    expect(await plan(w, boss)).toMatchObject({ name: 'free' });
    expect((await bills(w, boss)).credit).toBe(0);
  });
  it('and not off the next bill of somebody’s own Pro that became the team’s', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await pay(w, boss, 'pro_month');
    const org = (await w.req('/team', { cookie: boss, body: { name: 'Acme' } })).json.id;
    await pay(w, boss, 'team_trial');
    expect(
      (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_25' } })).json.url,
    ).toContain('?done=1');
    const pi = (await w.c.db.one(sql`select trial_payment from plans where owner = ${org}`))!.trial_payment;
    await said(w, 'charge.refunded', { object: 'charge', payment_intent: pi, refunded: true });
    const [s] = await subs(w);
    await w.req(`/practice/portal/${s.customer}`, { cookie: boss, body: { act: 'month' } });
    expect(await billed(w)).toEqual([1500, 99_000]);
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 25 });
  });
  it('is not to be had again by whoever makes their team once more', async () => {
    const w = await make();
    const { boss, org } = await tried(w);
    const links = (
      await w.req('/team/invites', { cookie: boss, body: { emails: ['dev@acme.dev'], role: 'admin' } })
    ).json.links;
    const dev = await w.signIn('dev@acme.dev');
    await w.req('/team/join', { cookie: dev, body: { token: new URL(links[0]).searchParams.get('t') } });
    const id = async (cookie: string) => (await w.req('/me', { cookie })).json.user.id;
    const [b, d] = [await id(boss), await id(dev)];
    // the team is handed over, and its maker goes off and makes it again
    await w.req(`/team/members/${d}`, { method: 'PATCH', cookie: boss, body: { owner: true } });
    expect((await w.req(`/team/members/${b}`, { method: 'DELETE', cookie: boss })).status).toBe(200);
    const two = (await w.req('/team', { cookie: boss, body: { name: 'Acme again' } })).json.id;
    expect(two).not.toBe(org);
    const again = await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_trial' } });
    expect(again.json.error, again.text).toBe('trial_used');
    expect(await bills(w, boss)).toMatchObject({ trial: false });
    // a size is theirs to take as before, and so is the trial for somebody who has had none
    await pay(w, boss, 'team_10');
    expect(await plan(w, boss)).toMatchObject({ name: 'team', size: 10 });
    const other = await w.signIn('boss@other.dev');
    await w.req('/team', { cookie: other, body: { name: 'Other' } });
    expect(await bills(w, other)).toMatchObject({ trial: true });
    await pay(w, other, 'team_trial');
    expect(await plan(w, other)).toMatchObject({ name: 'team', size: 25 });
  });
  it('nor by whoever paid for it in a team that somebody else had made', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    const links = (
      await w.req('/team/invites', { cookie: boss, body: { emails: ['dev@acme.dev'], role: 'admin' } })
    ).json.links;
    const dev = await w.signIn('dev@acme.dev');
    await w.req('/team/join', { cookie: dev, body: { token: new URL(links[0]).searchParams.get('t') } });
    await pay(w, dev, 'team_trial');
    const d = (await w.req('/me', { cookie: dev })).json.user.id;
    expect((await w.req(`/team/members/${d}`, { method: 'DELETE', cookie: dev })).status).toBe(200);
    await w.req('/team', { cookie: dev, body: { name: 'Mine' } });
    const r = await w.req('/billing/checkout', { cookie: dev, body: { price: 'team_trial' } });
    expect(r.json.error, r.text).toBe('trial_used');
  });
});

describe('what Stripe says late', () => {
  it('a till that is told of after a change does not bring the old size back', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    const id = await till(w, boss, 'team_10');
    await settleTill(w, boss, id);
    expect((await w.req('/billing/change', { cookie: boss, body: { price: 'team_25' } })).status).toBe(200);
    expect(await plan(w, boss)).toMatchObject({ size: 25 });
    await said(w, 'checkout.session.completed', await billing.practiceGet(w.c, id));
    expect(await plan(w, boss)).toMatchObject({ size: 25 });
  });
  it('nor a plan that has ended', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    const id = await till(w, boss, 'team_10');
    await settleTill(w, boss, id);
    const [s] = await subs(w);
    await w.req(`/practice/portal/${s.customer}`, { cookie: boss, body: { act: 'end' } });
    expect(await plan(w, boss)).toMatchObject({ name: 'free' });
    await said(w, 'checkout.session.completed', await billing.practiceGet(w.c, id));
    expect(await plan(w, boss)).toMatchObject({ name: 'free' });
  });
});

describe('a size and the people who are on their way', () => {
  it('says how many are invited still, so that nobody takes one that will not hold them without being told', async () => {
    const w = await make();
    let boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    await pay(w, boss, 'team_25');
    const emails = Array.from({ length: 12 }, (_, i) => `p${i}@acme.dev`);
    const inv = (await w.req('/team/invites', { cookie: boss, body: { emails } })).json;
    expect(inv).toMatchObject({ sent: 12, over: 0 });
    expect(await bills(w, boss)).toMatchObject({ people: 1, coming: 12 });
    const dev = await w.signIn('p0@acme.dev');
    await w.req('/team/join', { cookie: dev, body: { token: new URL(inv.links[0]).searchParams.get('t') } });
    expect(await bills(w, boss)).toMatchObject({ people: 2, coming: 11 });
    // one that is too old to be taken up is nobody on their way
    w.clock.t += 15 * DAY;
    boss = await w.signIn('boss@acme.dev');
    expect(await bills(w, boss)).toMatchObject({ people: 2, coming: 0 });
  });
  it('tells whoever runs the team when it is full, and when one too many has come, also by the team’s own address', async () => {
    const w = await make();
    let boss = await w.signIn('boss@acme.dev');
    const org = (await w.req('/team', { cookie: boss, body: { name: 'Acme', domain: 'acme.dev' } })).json.id;
    await pay(w, boss, 'team_10');
    const comes = async (i: number): Promise<{ cookie: string; id: string }> => {
      const cookie = await w.signIn(`p${i}@acme.dev`);
      w.clock.t += 1000;
      expect((await w.req('/team/join', { cookie, body: {} })).status).toBe(200);
      return { cookie, id: (await w.req('/me', { cookie })).json.user.id };
    };
    const letters = () =>
      w.c.db.all(
        sql`select recipient, subject, body from outbox where kind = 'team' order by created_at, recipient`,
      );
    const subjects = async () => (await letters()).map((l) => [l.recipient, l.subject]);
    // somebody who runs it too, and reads Turkish
    const { id } = await comes(2);
    await w.req(`/team/members/${id}`, { method: 'PATCH', cookie: boss, body: { role: 'admin' } });
    await w.c.db.run(sql`update users set lang = 'tr' where id = ${id}`);
    for (let i = 3; i < 10; i++) await comes(i);
    expect(await letters()).toEqual([]);
    // the tenth: before anybody is one too many
    await comes(10);
    const full = [
      ['boss@acme.dev', 'Acme is full: 10 people'],
      ['p2@acme.dev', 'Acme doldu: 10 kişi'],
    ];
    expect(await subjects()).toEqual(full);
    const [en, tr] = (await letters()).map((l) => l.body);
    expect(en).toContain('p10@acme.dev joined Acme. You are 10 now, and your size is for up to 10.');
    expect(en).toContain('Whoever comes next is one too many.');
    expect(en).toContain('The next size is for up to 25 people, $990 a month.');
    expect(en).toContain('/app/billing');
    expect(tr).toContain('Sonraki büyüklük 25 kişiye kadar, ayda 990 $.');
    // the eleventh gets in, and that is told as well
    const last = await comes(11);
    const over = [
      ['boss@acme.dev', 'Acme is one over its size of 10'],
      ['p2@acme.dev', 'Acme, 10 kişilik büyüklüğünü aştı'],
    ];
    expect(await subjects()).toEqual([...full, ...over]);
    expect(await bills(w, boss)).toMatchObject({ people: 11, over: 1 });
    // to go and come back the same day is no news
    await w.req(`/team/members/${last.id}`, { method: 'DELETE', cookie: last.cookie });
    await comes(11);
    expect(await subjects()).toEqual([...full, ...over]);
    // and at the most we sell the next one can't come in, so that is what it says
    boss = await w.signIn('boss@acme.dev');
    expect((await w.req('/billing/change', { cookie: boss, body: { price: 'team_75' } })).status).toBe(200);
    for (let i = 0; i < 63; i++) {
      const more = newId('usr');
      await w.c.db.run(sql`insert into users (id, pub, email) values (${more}, ${more}, ${`${more}@x.dev`})`);
      await w.c.db.run(sql`insert into org_members (org_id, user_id) values (${org}, ${more})`);
    }
    await comes(75);
    const most = (await letters()).filter((l) => l.recipient === 'boss@acme.dev').at(-1)!;
    expect(most.subject).toBe('Acme is full: 75 people');
    expect(most.body).toContain('A team is up to 75 people here, so nobody else can join.');
    expect(most.body).not.toMatch(/one too many|\/app\/billing/);
    const cookie = await w.signIn('p76@acme.dev');
    expect((await w.req('/team/join', { cookie, body: {} })).json.error).toBe('team_full');
  });
});
