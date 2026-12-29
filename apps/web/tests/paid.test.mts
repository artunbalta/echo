/** Paying for a desk (C154): who has what after each thing that can happen on Stripe's side, with a Stripe that is made up here. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
process.env.FORENOD_DESKS = 'memory';
delete process.env.STRIPE_SECRET_KEY;
const { DESK, LISTEN, partOf, renews, share } = await import('../src/lib/desk/plans.ts');
const { memory } = await import('../src/lib/desk/back.ts');
const { arrived, current, granted, sells, toPay } = await import('../src/lib/desk/paid.ts');
const { turn, used } = await import('../src/lib/desk/keep.ts');
const { deskTill } = await import('../../api/src/desk.ts');
const { POST: masa } = await import('../src/app/api/masa/route.ts');
const { GET: odendi } = await import('../src/app/api/masa/odendi/route.ts');
const { draft, owner } = await import('../src/lib/legal.ts');

const DAY = 864e5, NOW = Date.UTC(2027, 0, 10), MONTH = NOW + 30 * DAY;
/** As much of Stripe as a desk uses. */
function stripe() {
  let n = 0;
  const gone = () => { throw Object.assign(Error('no such thing'), { code: 'resource_missing' }); };
  const s = {
    down: false, made: [] as any[], ends: [] as string[], portal: [] as any[], pages: new Map<string, any>(), subs: new Map<string, any>(), list: [] as any[], things: new Set<string>(),
    up() { if (this.down) throw Object.assign(Error('down'), { code: 'api_connection_error' }); },
    /** Somebody pays on the page. */
    pay(id: string, over: object = {}) {
      const p = s.pages.get(id), sub = { id: 'sub_' + ++n, status: 'active', customer: p.customer ?? 'cus_' + n, cancel_at_period_end: false, cancel_at: null, items: { data: [{ id: 'si_' + n, current_period_end: MONTH / 1000, price: { product: 'forenod_masa_' + p.metadata.plan } }] }, ...over };
      s.subs.set(sub.id, sub); Object.assign(p, { status: 'complete', payment_status: 'paid', url: null, subscription: sub }); return sub;
    },
  };
  const api = {
    products: { retrieve: async (id: string) => (s.up(), s.things.has(id) ? { id } : gone()), create: async (o: any) => { s.things.add(o.id); return o; } },
    prices: {
      list: async (o: any) => (s.up(), { data: s.list.filter((p) => p.active && o.lookup_keys.includes(p.lookup_key)) }),
      create: async (o: any) => { for (const p of s.list) if (p.lookup_key === o.lookup_key) p.lookup_key = null; const p = { id: 'price_' + ++n, active: true, ...o }; s.list.push(p); return p; },
    },
    checkout: { sessions: {
      create: async (o: any) => { s.up(); const p = { ...o, id: 'cs_test_' + ++n, url: 'https://checkout.test/' + n, status: 'open', payment_status: 'unpaid' }; s.made.push(o); s.pages.set(p.id, p); return p; },
      retrieve: async (id: string) => (s.up(), s.pages.get(id) ?? gone()),
      expire: async (id: string) => { s.ends.push(id); s.pages.get(id).status = 'expired'; },
    } },
    subscriptions: { retrieve: async (id: string) => (s.up(), s.subs.get(id) ?? gone()), cancel: async (id: string) => { s.up(); s.ends.push(id); s.subs.get(id).status = 'canceled'; } },
    billingPortal: { configurations: { list: async () => ({ data: [] }), create: async (o: any) => { s.portal.push(o); return { id: 'bpc_1' }; }, update: async () => ({ id: 'bpc_1' }) }, sessions: { create: async (o: any) => { s.portal.push(o); return { url: 'https://portal.test' }; } } },
  };
  return Object.assign(s, { till: deskTill(api as never, { pro: 1500, ultra: 4900 }) });
}
const somebody = async (db = memory(), mail = 'p@ornek.test') => ({ db, p: (await db.create(mail, 'uzun-sifre-1', 'P')) as any });
const APP = 'https://forenod.com';
/** From the page to pay on to the plan. */
async function buys(plan: 'pro' | 'ultra' = 'pro') {
  const s = stripe(), { db, p } = await somebody(), to = await toPay(db, p, plan, APP, s.till); assert.ok('url' in to);
  const open = (await db.person(p.id))!, sub = s.pay(open.till!); return { s, db, sub, page: open.till!, p: await arrived(db, open, NOW, s.till) };
}

test('paying opens the plan, what was used on the free one is not taken from it, and the page is the one that was bought', async () => {
  const { s, p, db } = await buys();
  assert.deepEqual([p.plan, p.till, p.paid!.until, p.paid!.ending, p.paid!.late], ['pro', null, MONTH, false, false]);
  const o = s.made[0];
  assert.deepEqual([o.mode, o.managed_payments.enabled, o.client_reference_id, o.metadata.plan], ['subscription', true, p.id, 'pro']);
  assert.match(o.success_url, /^https:\/\/forenod\.com\/api\/masa\/odendi\?session=\{CHECKOUT_SESSION_ID\}$/);
  const made = s.list.find((x) => x.lookup_key === 'forenod_masa_pro_month');
  assert.deepEqual([made.unit_amount, made.tax_behavior, made.recurring.interval], [DESK.pro.month, 'inclusive', 'month']);
  for (const k of ['automatic_tax', 'payment_method_types', 'adaptive_pricing', 'customer_update']) assert.equal(k in o, false, k + ' is not Stripe’s to be told where it is the seller');
  assert.equal(await used(db, p), 0);
});

test('nobody pays twice: an open page is opened again, and one that was paid on is what they have', async () => {
  const s = stripe(), { db, p } = await somebody(), a: any = await toPay(db, p, 'pro', APP, s.till), at = (await db.person(p.id))!, b: any = await toPay(db, at, 'pro', APP, s.till);
  assert.equal(a.url, b.url); assert.equal(s.pages.size, 1);
  const c: any = await toPay(db, at, 'ultra', APP, s.till), then = (await db.person(p.id))!;
  assert.notEqual(c.url, a.url); assert.deepEqual(s.ends, [at.till], 'the page for the other plan cannot be paid on any more');
  s.pay(then.till!);
  const d: any = await toPay(db, then, 'pro', APP, s.till);
  assert.equal(d.person.plan, 'ultra'); assert.equal(s.pages.size, 2);
});

test('from one plan to the other goes over Stripe’s own page, on the same subscription', async () => {
  const { s, db, p, sub } = await buys(), to: any = await toPay(db, p, 'ultra', APP, s.till), o = s.portal.at(-1);
  assert.equal(to.url, 'https://portal.test'); assert.equal(s.pages.size, 1);
  assert.equal(o.flow_data.subscription_update_confirm.subscription, sub.id);
  assert.equal(o.flow_data.subscription_update_confirm.items[0].price, s.list.find((x) => x.lookup_key === 'forenod_masa_ultra_month').id);
  sub.items.data[0].price.product = 'forenod_masa_ultra';
  assert.equal((await current(db, p, NOW + 1, s.till)).plan, 'pro', 'asked once a day');
  assert.equal((await current(db, p, NOW + 1, s.till, true)).plan, 'ultra', 'and at once when they come back from there');
});

test('ended, it is theirs to the end of what was paid; then the free plan, with nothing given again', async () => {
  const { s, db, p, sub } = await buys(); sub.cancel_at_period_end = true;
  const told = await current(db, p, NOW + 2 * DAY, s.till);
  assert.deepEqual([told.plan, told.paid!.ending], ['pro', true]);
  sub.status = 'canceled';
  const after = await current(db, told, MONTH + 1, s.till);
  assert.deepEqual([after.plan, after.paid, after.was], ['free', null, p.paid!.customer]);
  for (let i = 0; i < DESK.free.credits!; i++) await turn(db, after, true, MONTH);
  assert.equal((await turn(db, after, true, MONTH + 40 * DAY)).ok, false);
  await toPay(db, after, 'pro', APP, s.till);
  assert.equal(s.made.at(-1).customer, p.paid!.customer, 'whoever comes back finds their bills');
});

test('a card that fails is told and takes nothing yet; Stripe not answering takes nothing for three days', async () => {
  const { s, db, p, sub } = await buys(); sub.status = 'past_due';
  const late = await current(db, p, NOW + 2 * DAY, s.till);
  assert.deepEqual([late.plan, late.paid!.late], ['pro', true]);
  s.down = true;
  assert.equal((await current(db, late, MONTH + 2 * DAY, s.till)).plan, 'pro');
  assert.equal((await current(db, late, MONTH + 4 * DAY, s.till)).plan, 'free');
});

test('in a company they are the company’s, and what they pay themselves changes nothing there', async () => {
  const { s, db, p, sub } = await buys(), inside = (await db.change(p.id, { plan: 'company', company: 'firma-1' }))!;
  assert.equal((await granted(db, inside, inside.paid!, NOW)).plan, 'company');
  sub.status = 'canceled';
  assert.deepEqual([(await current(db, inside, MONTH + 1, s.till)).plan], ['company']);
});

test('what was bought opens only the desk it was bought for', async () => {
  const { s, db, page } = await buys(), other = (await db.create('b@ornek.test', 'uzun-sifre-1', 'B')) as any, sly = (await db.change(other.id, { till: page }))!, now = await arrived(db, sly, NOW, s.till);
  assert.deepEqual([now.plan, now.paid, now.till], ['free', null, null]);
  s.pages.set('cs_test_baska', { id: 'cs_test_baska', status: 'complete', payment_status: 'paid', metadata: { what: 'takim', desk: other.id } });
  assert.equal(await s.till.came('cs_test_baska'), null, 'nor does anything else that is sold on the same account');
});

test('leaving ends what is paid, and closes a page left open', async () => {
  const { s, p, sub } = await buys(); await s.till.end({ sub: p.paid!.sub }); assert.deepEqual(s.ends, [sub.id]);
  await s.till.end({ sub: p.paid!.sub }); assert.deepEqual(s.ends, [sub.id], 'what has ended is not ended again');
  const t = stripe(), q = await somebody(); await toPay(q.db, q.p, 'pro', APP, t.till); const at = (await q.db.person(q.p.id))!;
  await t.till.end({ session: at.till! }); assert.deepEqual(t.ends, [at.till]);
  const u = stripe(), r = await somebody(); await toPay(r.db, r.p, 'pro', APP, u.till); const paid = u.pay((await r.db.person(r.p.id))!.till!);
  await u.till.end({ session: (await r.db.person(r.p.id))!.till! }); assert.deepEqual(u.ends, [paid.id], 'paid and not known here yet: that ends as well');
  u.down = true; await assert.rejects(u.till.end({ sub: 'sub_x' }), 'where it cannot be ended the desk is not deleted');
});

test('a trial key sells nothing on the live site, and without a key nothing is sold at all', async () => {
  assert.deepEqual([sells('sk_test_x', true, false), sells('sk_test_x', false, false), sells('sk_live_x', true, false), sells('rk_live_x', true, false), sells('', false, false), sells('pk_live_x', true, false)], [false, true, true, true, false, false]);
  const ask = (body: unknown, jar = '') => new Request('http://masa.test/api/masa', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.9.0.1', cookie: jar }, body: JSON.stringify(body) });
  const r = await masa(ask({ op: 'kayit', mail: 's@ornek.test', name: 'S', password: 'uzun-sifre-1' })), jar = r.headers.get('set-cookie')!.split(';')[0], { me } = (await r.json()) as any;
  assert.deepEqual([me.sells, me.paid, me.plan], [false, null, 'free']);
  for (const body of [{ op: 'ode', plan: 'pro' }, { op: 'ode', plan: 'unlimited' }, { op: 'kart' }]) assert.equal((await masa(ask(body, jar))).status, 503);
  const back = (q: string, c = jar) => odendi(new Request('http://masa.test/api/masa/odendi' + q, { headers: { cookie: c, host: 'masa.test' } })).then((x) => x.headers.get('location'));
  assert.equal(await back('?session=cs_test_1'), 'http://masa.test/dashboard'); assert.equal(await back('?session=cs_test_1', ''), 'http://masa.test/start?in');
  assert.equal(((await (await masa(ask({ op: 'ben' }, jar))).json()) as any).me.plan, 'free');
});

test('nothing is sold on the live site while nobody’s name and address stand on it', () => {
  assert.deepEqual([draft({ name: '', address: '' }), draft({ name: 'Deniz Er', address: '' }), draft({ name: '', address: 'Bir Sokak 1' }), draft({ name: 'Deniz Er', address: 'Bir Sokak 1' })], [true, true, true, false]);
  assert.deepEqual([sells('sk_live_x', true, true), sells('sk_test_x', false, true)], [false, true], 'a trial at home needs neither');
  const was = [process.env.LEGAL_NAME, process.env.LEGAL_ADDRESS];
  try {
    delete process.env.LEGAL_NAME; delete process.env.LEGAL_ADDRESS; assert.equal(sells('sk_live_x', true), false);
    process.env.LEGAL_NAME = ' Deniz  Er '; process.env.LEGAL_ADDRESS = 'Bir Sokak 1,\n Londra'; assert.equal(sells('sk_live_x', true), true);
    assert.deepEqual(owner(), { name: 'Deniz Er', address: 'Bir Sokak 1, Londra' });
  } finally { for (const [i, k] of (['LEGAL_NAME', 'LEGAL_ADDRESS'] as const).entries()) if (was[i] === undefined) delete process.env[k]; else process.env[k] = was[i]; }
});

test('ending it is a page of its own, one press away, and only for what somebody pays for', async () => {
  const { s, p } = await buys(); await s.till.manage({ customer: p.paid!.customer, sub: p.paid!.sub, end: true, app: APP, lang: 'en' });
  const at = s.portal.at(-1); assert.deepEqual([at.flow_data.type, at.flow_data.subscription_cancel.subscription, at.locale], ['subscription_cancel', p.paid!.sub, 'en']);
  assert.equal(at.flow_data.after_completion.redirect.return_url, APP + '/api/masa/odendi');
  await s.till.manage({ customer: p.paid!.customer, app: APP, lang: 'en' }); assert.equal(s.portal.at(-1).flow_data, undefined, 'the card and the bills are the whole page');
});

test('a long telling is two, both are given back, and the last one is heard to its end', async () => {
  const { db, p } = await somebody(), who = { ...p, plan: 'pro' as const };
  const a = await turn(db, who, true, NOW, LISTEN); assert.ok(a.ok && a.used === 1);
  const b = await turn(db, who, true, NOW, LISTEN + 1); assert.ok(b.ok && b.used === 3); await b.giveBack(); assert.equal(await used(db, who, NOW), 1);
  for (let i = 0; i < DESK.free.credits! - 1; i++) await turn(db, p, true, NOW);
  const last = await turn(db, p, true, NOW, LISTEN * 2); assert.ok(last.ok && last.used === DESK.free.credits);
  assert.equal((await turn(db, p, true, NOW, 10)).ok, false);
});

test('the ring: how much is left, never all once something is used, never none while there is one, and said as it is spoken', () => {
  const at = (plan: any, n: number) => share({ plan, used: n });
  assert.deepEqual([at('free', 0), at('free', 3), at('free', 10), at('free', 12), at('ultra', 1), at('ultra', 4999), at('unlimited', 900)], [100, 70, 0, 0, 99, 1, null]);
  assert.deepEqual([68, 2, 3, 6, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(partOf), ['%68’i', '%2’si', '%3’ü', '%6’sı', '%9’u', '%10’u', '%20’si', '%30’u', '%40’ı', '%50’si', '%60’ı', '%70’i', '%80’i', '%90’ı', '%100’ü']);
});
test('Stripe is opened in the language of the desk, and a page left open in the other one is not given again (C188)', async () => {
  const s = stripe(), { db, p } = await somebody(), a: any = await toPay(db, p, 'pro', APP, s.till, 'tr'), at = (await db.person(p.id))!; assert.equal(s.made.at(-1).locale, 'tr');
  assert.equal(((await toPay(db, at, 'pro', APP, s.till, 'tr')) as any).url, a.url); assert.equal(s.made.length, 1);
  const b: any = await toPay(db, at, 'pro', APP, s.till, 'en'), then = (await db.person(p.id))!; assert.notEqual(b.url, a.url); assert.equal(s.made.at(-1).locale, 'en'); assert.equal(s.ends.length, 1);
  s.pay(then.till!); const paid: any = await toPay(db, then, 'pro', APP, s.till, 'en'); await toPay(db, paid.person, 'ultra', APP, s.till, 'tr'); assert.equal(s.portal.at(-1).locale, 'tr');
  assert.equal(renews('en-GB', new Date(2026, 11, 29)), '1 January'); assert.equal(renews('tr-TR', new Date(2026, 11, 29)), '1 Ocak');
});
