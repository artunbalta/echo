// `npm run stripe:setup`: makes the products, the prices, the customer portal and the webhook in your Stripe account.
// Running it again changes nothing that is already right.
// It reads STRIPE_SECRET_KEY and APP_URL from .env.local. A live key is refused unless you add `-- --live`.
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { PRICES } from '../apps/api/src/prices.ts';

const root = resolve(import.meta.dirname, '..');
if (existsSync(join(root, '.env.local'))) process.loadEnvFile(join(root, '.env.local'));
const key = process.env.STRIPE_SECRET_KEY;
const live = /^(sk|rk)_live_/.test(key ?? '');
const app = (process.env.APP_URL || 'http://localhost:4747').replace(/\/+$/, '');
const stop = (text) => {
  console.error(`\n  ${text}\n`);
  process.exit(1);
};
if (!key)
  stop(
    'There is no STRIPE_SECRET_KEY. In the Stripe dashboard, in a sandbox: Developers, API keys. Put it in .env.local in this folder and run this again.',
  );
if (live && !process.argv.includes('--live'))
  stop('This is a live key. If you mean it: npm run stripe:setup -- --live');

const Stripe = createRequire(join(root, 'apps/api/package.json'))('stripe');
const stripe = new (Stripe.default ?? Stripe)(key, { apiVersion: '2026-12-16.endive' });
const did = (what, how) => console.log(`  ${how.padEnd(9)}${what}`);
console.log(`\n  Stripe, ${live ? 'live' : 'sandbox'}\n`);

// Software as a service, for business use. Managed Payments sells it, so Stripe works out and pays the tax.
const PRODUCTS = {
  forenod_pro: { name: 'Forenod Pro', description: 'Every tool, every kind of action, no monthly limit.' },
  forenod_team: {
    name: 'Forenod Team',
    description:
      'Pro for everybody in a team, and the echoes they lend each other. One price for the whole team.',
  },
};
for (const [id, p] of Object.entries(PRODUCTS)) {
  const have = await stripe.products.retrieve(id).catch((e) => {
    if (e.code === 'resource_missing') return null;
    throw e;
  });
  if (!have) await stripe.products.create({ id, ...p, tax_code: 'txcd_10103001' });
  did(p.name, have ? 'there' : 'made');
}

const made = {};
for (const [id, p] of Object.entries(PRICES)) {
  const look = `forenod_${id}`;
  const have = (await stripe.prices.list({ lookup_keys: [look], active: true, limit: 1 })).data[0];
  const every = p.every === 'once' ? undefined : p.every;
  const text = `$${p.amount / 100} ${every ? `a ${every}` : 'once'}, ${p.name}`;
  if (have && have.unit_amount === p.amount && have.recurring?.interval === every) {
    did(text, 'there');
    made[id] = have.id;
    continue;
  }
  const price = await stripe.prices.create({
    product: id.startsWith('team') ? 'forenod_team' : 'forenod_pro',
    currency: 'usd',
    unit_amount: p.amount,
    ...(every ? { recurring: { interval: every } } : {}),
    tax_behavior: 'exclusive',
    lookup_key: look,
    transfer_lookup_key: true,
    nickname: p.name,
  });
  made[id] = price.id;
  did(text, have ? 'changed' : 'made');
}

// Where a customer cancels, changes the card or finds an invoice, and where Pro changes between monthly and yearly. Pro and Team
// have a page each, so nobody is shown the other's prices. A team changes its size on Forenod's own page, which knows how many
// people are in it: here it could take one that does not hold them.
const portals = (await stripe.billingPortal.configurations.list({ active: true, limit: 100 })).data;
for (const [plan, prices] of Object.entries({ pro: ['pro_month', 'pro_year'], team: [] })) {
  const want = {
    business_profile: {
      headline: 'Forenod',
      ...(app.startsWith('https:')
        ? { privacy_policy_url: `${app}/privacy`, terms_of_service_url: `${app}/terms` }
        : {}),
    },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: false },
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
      subscription_update: prices.length
        ? {
            enabled: true,
            default_allowed_updates: ['price'],
            proration_behavior: 'create_prorations',
            products: [{ product: `forenod_${plan}`, prices: prices.map((p) => made[p]) }],
          }
        : { enabled: false },
    },
  };
  const have = portals.find((c) => c.metadata?.forenod === plan);
  if (have) await stripe.billingPortal.configurations.update(have.id, want);
  else await stripe.billingPortal.configurations.create({ metadata: { forenod: plan }, ...want });
  did(`Customer page, ${plan}`, have ? 'there' : 'made');
}

const EVENTS = [
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
  'refund.created',
  'charge.refunded',
  'charge.dispute.created',
  'charge.dispute.funds_withdrawn',
];
if (app.startsWith('https:')) {
  const url = `${app}/v1/webhooks/stripe`;
  const have = (await stripe.webhookEndpoints.list({ limit: 100 })).data.find((w) => w.url === url);
  if (have) {
    await stripe.webhookEndpoints.update(have.id, { enabled_events: EVENTS });
    did(`Webhook ${url}`, 'there');
  } else {
    const w = await stripe.webhookEndpoints.create({
      url,
      enabled_events: EVENTS,
      api_version: '2026-12-16.endive',
    });
    did(`Webhook ${url}`, 'made');
    console.log(
      `\n  Put this in the server's secrets. Stripe shows it only now:\n  STRIPE_WEBHOOK_SECRET=${w.secret}`,
    );
  }
} else {
  console.log(`
  On this computer, let Stripe's own program bring the events in, and put the whsec_ it prints
  into .env.local as STRIPE_WEBHOOK_SECRET:
  stripe listen --forward-to ${app}/v1/webhooks/stripe`);
}
console.log(`
  Try it: card 4242 4242 4242 4242, any later date, any three digits.
  Managed Payments has to be switched on once in the dashboard: Settings, Managed Payments.
`);
