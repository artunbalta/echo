/** The money (stage 6): the guide's own example comes out as it stands there, and what is said of our plans is what the sums give. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const { UNIT, TRIAL, guide, portfolio, ours, month, first, DAY, DENSE, MEASURED, perCredit } = await import('../../../research/maliyet/hesap.ts');
const near = (a: number, b: number, d: number, say = '') => assert.ok(Math.abs(a - b) <= d, `${say} ${a} ≠ ${b}`);

test('section 9 of the guide, worked out again', () => {
  [0.00155, 0.0009, 0.00705, 0.004125, 0.0006325].forEach((x, i) => near(UNIT[i], x, 1e-9)); near(TRIAL, 0.04154, 5e-6);
  for (const [plan, annual, revenue, model, fee, cost, margin] of [['Personal', false, 12.99, 0.2623, 0.6897, 1.332, 89.75], ['Personal', true, 10.825, 0.2623, 0.3498, 0.9921, 90.84], ['Pro', false, 24.99, 0.8458, 1.0497, 2.5455, 89.81], ['Pro', true, 20.825, 0.8458, 0.6498, 2.1456, 89.7], ['Team', false, 39, 1.2406, 1.23, 3.7206, 90.46], ['Team', true, 32.5, 1.2406, 0.98, 3.4706, 89.32]] as const) { const r = guide(plan, { annual }); near(r.revenue, revenue, 6e-5, plan); near(r.model, model, 6e-5, plan); near(r.fee, fee, 6e-5, plan); near(r.cost, cost, 6e-5, plan); near(r.margin, margin, 6e-3, plan); }
  const hard = { rate: 2, ops: 2, searches: 30 }; near(guide('Personal', hard).margin, 82.95, 6e-3); near(guide('Pro', { ...hard, annual: true }).margin, 81.36, 6e-3); near(guide('Team', { ...hard, annual: true }).margin, 80.92, 6e-3);
  for (const [n, cost, margin] of [[10, 6.0581, 53.36], [40, 2.6694, 79.45], [100, 1.9916, 84.67], [1000, 1.5849, 87.8]]) { near(portfolio(n).cost, cost, 6e-5); near(portfolio(n).margin, margin, 6e-3); }
  for (const [price, margin] of [[14.99, 86.31], [16.99, 87.57], [19.99, 88.99], [22.99, 90.03]]) near(portfolio(100, { price }).margin, margin, 6e-3);
  assert.equal(first((n) => portfolio(n).margin >= 80), 43); near(portfolio(100, { extra: 0.1 }).margin, 80.82, 6e-3);
});

test('ours: a telling costs what the reader billed, and the plans leave what is said they leave', () => {
  near(DAY, 0.0047, 5e-5); near(DENSE, 0.0145, 1e-4); assert.ok(MEASURED.every((m) => perCredit(m) <= DENSE), 'the dearest one is the dearest');
  near(ours({ plan: 'pro', tellings: 0 }).left, 10.8, 0.05); near(ours({ plan: 'ultra', tellings: 0 }).left, 36, 0.05); near(ours({ plan: 'pro', tellings: 500 }).left, 8.5, 0.05); near(ours({ plan: 'pro', tellings: 500, each: DENSE }).left, 3.6, 0.05); near(ours({ plan: 'ultra', tellings: 5000 }).left, 12.3, 0.05);
  assert.ok(ours({ plan: 'pro', tellings: 500 }).reading < 5, 'reading stays under the five dollars the founder set, on ordinary days');
});

test('the page says what the sums say', () => {
  const page = readFileSync(new URL('../../../research/maliyet/RESULTS.md', import.meta.url), 'utf8'), pc = (x: number) => (x < 0 ? '−' : '') + '%' + Math.abs(Math.round(x)), d = (x: number) => (x < 0 ? '−' : '') + '$' + Math.abs(x).toFixed(2).replace('.', ',');
  for (const c of [{ plan: 'pro', tellings: 30 }, { plan: 'pro', tellings: 500 }, { plan: 'pro', tellings: 500, each: DENSE }, { plan: 'ultra', tellings: 30 }, { plan: 'ultra', tellings: 5000 }, { plan: 'ultra', tellings: 5000, each: DENSE }] as const) { const r = ours(c); assert.ok(page.includes(`| ${d(r.reading)} | ${d(r.left)} | ${pc(r.margin)} |`), `${c.plan} ${c.tellings}: | ${d(r.reading)} | ${d(r.left)} | ${pc(r.margin)} |`); }
  for (const n of [10, 40, 100, 1000]) { const r = month(n); assert.ok(page.includes(`| ${n.toLocaleString('tr-TR')} | ${d(r.left)} | ${pc(r.margin)} |`), `${n}: | ${d(r.left)} | ${pc(r.margin)} |`); }
  assert.ok(page.includes(`ilk **${first((n) => month(n).left > 0)} ödeyen**`), String(first((n) => month(n).left > 0)));
});
