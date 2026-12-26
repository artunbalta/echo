import type Stripe from 'stripe';
import { describe, expect, it } from 'vitest';
import { humanSales, humanTill } from '../src/human.ts';

/** A Stripe that keeps what it was asked, and answers what the test says. */
function fake(session: unknown = null, sub: unknown = null) {
  const asked: any[] = [];
  const s = {
    checkout: {
      sessions: {
        create: async (x: unknown) => (asked.push(x), { url: 'https://checkout.example/x' }),
        retrieve: async () => session,
      },
    },
    subscriptions: { retrieve: async () => sub },
    billingPortal: {
      sessions: { create: async (x: unknown) => (asked.push(x), { url: 'https://portal.example/x' }) },
    },
  };
  return { till: humanTill(s as unknown as Stripe), asked };
}
const AT = 1_800_000_000,
  DAY = 86_400_000;
const sold = (o: object) => ({
  id: 'cs_test_1',
  status: 'complete',
  payment_status: 'paid',
  created: AT,
  subscription: null,
  metadata: { what: 'human', kind: 'evening', hours: '24' },
  ...o,
});
const month = (status: string) => ({
  id: 'sub_1',
  status,
  customer: 'cus_1',
  items: { data: [{ current_period_end: AT + 30 * 86_400 }] },
});

describe('the till of "Who’s human?"', () => {
  it('sells nothing without its own word, whatever else the key serves', () => {
    expect(humanSales({ STRIPE_SECRET_KEY: 'x' }, false)).toBe('closed');
    expect(humanSales({ STRIPE_SECRET_KEY: 'x' }, true)).toBe('closed');
    expect(humanSales({ STRIPE_SECRET_KEY: 'x', ECHO_HUMAN_SALES: '1' }, false)).toBe('open');
    expect(humanSales({ ECHO_HUMAN_SALES: '1' }, false)).toBe('closed');
    expect(humanSales({}, true)).toBe('practice');
  });

  it('asks for the price once for an evening and each month for a team, and names nobody', async () => {
    const { till, asked } = fake();
    const o = { name: 'x', hours: 24, app: 'https://a.example', lang: 'en' as const };
    expect(await till.sell({ ...o, kind: 'evening', cents: 1200 })).toBe('https://checkout.example/x');
    await till.sell({ ...o, kind: 'team', cents: 14900 });
    const [evening, team] = asked;
    expect(evening.mode).toBe('payment');
    expect(evening.line_items[0].price_data.unit_amount).toBe(1200);
    expect(evening.line_items[0].price_data.recurring).toBeUndefined();
    expect(team.mode).toBe('subscription');
    expect(team.line_items[0].price_data.recurring).toEqual({ interval: 'month' });
    expect(team.subscription_data.metadata.what).toBe('human');
    for (const x of asked) {
      // the plans' own webhook takes a session for a payment of a plan by its owner: this one has none
      expect(x.client_reference_id).toBeUndefined();
      expect(x.metadata.owner).toBeUndefined();
      expect(x.managed_payments).toEqual({ enabled: true });
      expect(x.success_url).toContain('/api/human/paid?session={CHECKOUT_SESSION_ID}');
    }
  });

  it('gives an evening its hours from when it was bought, however often it is asked', async () => {
    const { till } = fake(sold({}));
    const a = await till.sold('cs_test_1');
    expect(a).toEqual({ id: 'cs_test_1', kind: 'evening', from: AT * 1000, exp: AT * 1000 + DAY });
    expect(await till.sold('cs_test_1')).toEqual(a);
  });

  it('gives nothing for a till that was left, not paid at, or another product’s', async () => {
    for (const x of [
      { status: 'open' },
      { payment_status: 'unpaid' },
      { metadata: { owner: 'u1', plan: 'pro' } },
      { metadata: {} },
      { metadata: { what: 'human', kind: 'castle' } },
    ])
      expect(await fake(sold(x)).till.sold('cs_test_1')).toBeNull();
  });

  it('has a team until its month ends and a day over, and not once it was ended', async () => {
    const team = { metadata: { what: 'human', kind: 'team', hours: '24' } };
    const until = (AT + 30 * 86_400) * 1000 + DAY;
    const got = await fake(sold({ ...team, subscription: month('active') })).till.sold('cs_test_1');
    expect(got).toMatchObject({ kind: 'team', sub: 'sub_1', exp: until });
    expect(await fake(sold({ ...team, subscription: month('canceled') })).till.sold('cs_test_1')).toBeNull();
    expect(await fake(null, month('past_due')).till.paidTill('sub_1')).toBe(until);
    expect(await fake(null, month('canceled')).till.paidTill('sub_1')).toBeNull();
    expect(await fake(null, month('unpaid')).till.paidTill('sub_1')).toBeNull();
  });

  it('opens Stripe’s own page for the card and the bills', async () => {
    const { till, asked } = fake(null, month('active'));
    expect(await till.manage('sub_1', 'https://a.example')).toBe('https://portal.example/x');
    expect(asked[0]).toEqual({ customer: 'cus_1', return_url: 'https://a.example/human' });
  });
});
