/** The one question at the door (C191): how they want to begin, whom it is asked, and where whoever leaves Stripe's page unpaid finds themselves. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
need.extensions['.css'] = (m: any) => { m.exports = { __esModule: true, default: new Proxy({}, { get: (_, k) => String(k) }) }; };
process.env.FORENOD_DESKS = 'memory';
delete process.env.STRIPE_SECRET_KEY;
const { asksPlan, chosen, DESK } = await import('../src/lib/desk/plans.ts');
const { memory } = await import('../src/lib/desk/back.ts');
const { toPay } = await import('../src/lib/desk/paid.ts');
const { deskTill } = await import('../../api/src/desk.ts');
const { default: Plan } = await import('../src/components/door/Plan.tsx');
const { default: Start } = await import('../src/components/door/Start.tsx');
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('it is asked of a new free desk where something can be bought, and of nobody else', () => {
  const free = { plan: 'free', sells: true } as const;
  assert.equal(asksPlan(free, null, false), true);
  assert.equal(asksPlan(free, 'pro', false), true, 'chosen and not paid yet: it is still open');
  assert.equal(asksPlan(free, 'free', false), false, 'chosen on the pricing page');
  assert.equal(asksPlan(free, null, true), false, 'the company pays for whoever it called');
  assert.equal(asksPlan({ ...free, sells: false }, null, false), false, 'nothing to choose from');
  for (const plan of ['pro', 'ultra', 'company', 'unlimited'] as const) assert.equal(asksPlan({ plan, sells: true }, null, false), false, plan);
  assert.deepEqual(['pro', 'ultra', 'free', 'company', 'unlimited', '', undefined, ['pro']].map(chosen), ['pro', 'ultra', 'free', null, null, null, null, null]);
});

test('free stands first and costs nothing, and the prices are the ones of the list', () => {
  for (const [lang, free, cost] of [['tr', 'Ücretsiz', `ayda ${DESK.pro.month / 100} $`], ['en', 'Free', `$${DESK.pro.month / 100} a month`]] as const) {
    const said = text(renderToStaticMarkup(createElement(Plan, { lang })));
    assert.ok(said.indexOf(free) >= 0 && said.indexOf(free) < said.indexOf('Pro') && said.indexOf('Pro') < said.indexOf('Ultra'), said);
    assert.ok(said.includes(cost), said);
    assert.match(said, lang === 'tr' ? /Kart istemez/ : /No card/); assert.match(said, lang === 'tr' ? /her ay yenilenir/ : /renew each month/);
  }
});

test('whoever chose Pro on the pricing page is told what comes next, and keeps the choice when they turn out to have an account', () => {
  const at = (plan?: 'pro' | 'free') => renderToStaticMarkup(createElement(Start, { lang: 'tr', way: 'up', plan }));
  assert.match(text(at('pro')), /Pro, ayda 15 \$\. Ödeme bir sonraki adımda\./); assert.doesNotMatch(text(at('pro')), /anlatışın ücretsiz/);
  assert.match(at('pro'), /href="\/start\?in&amp;plan=pro"/);
  for (const plan of [undefined, 'free'] as const) { assert.doesNotMatch(text(at(plan)), /Ödeme bir sonraki/); assert.match(text(at(plan)), /İlk 10 anlatışın ücretsiz/); }
});

test('leaving the payment page unpaid leads back to the question when it was opened there, and to the settings when it was opened there', async () => {
  const made: any[] = [], api = {
    products: { retrieve: async (id: string) => ({ id }) }, prices: { list: async (o: any) => ({ data: o.lookup_keys.map((k: string) => ({ id: 'price_' + k, lookup_key: k, active: true, unit_amount: 1500, currency: 'usd', recurring: { interval: 'month' } })) }), create: async (o: any) => ({ id: 'price_1', ...o }) },
    checkout: { sessions: { create: async (o: any) => (made.push(o), { id: 'cs_test_' + made.length, url: 'https://checkout.test' }), retrieve: async () => null } },
  }, till = deskTill(api as never, { pro: 1500, ultra: 4900 });
  for (const [mail, door, back] of [['a@ornek.test', true, 'https://forenod.com/start?plan'], ['b@ornek.test', undefined, 'https://forenod.com/dashboard#ayarlar']] as const) {
    const db = memory(), p = (await db.create(mail, 'uzun-sifre-1', 'P')) as any;
    assert.ok('url' in (await toPay(db, p, 'pro', 'https://forenod.com', till, 'tr', door))); assert.equal(made.at(-1).cancel_url, back);
  }
});
