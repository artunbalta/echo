import { sql, type Tx } from '@forenod/db';
import { iso, type Ctx } from './env.ts';
import { MOST, fits } from './prices.ts';
export * from './prices.ts';
export type PlanName = 'free' | 'pro' | 'team';
export interface Plan {
  name: PlanName;
  /** it is being tried, until then: fourteen days of Pro that cost nothing, or a team's thirty days */ trial: {
    ends: string;
  } | null;
  grace: string | null;
  periodEnd: string | null;
  ending: boolean;
  cycle: string | null;
  /** for how many people a team's plan is: 10, 25 or 75 */ size: number | null;
  founding: boolean;
  customer: boolean;
  org: { id: string; name: string; role: string; policy: Policy } | null;
  limits: {
    tools: number | null;
    grants: number | null;
    seals: number | null;
    quiet: boolean;
    fullReport: boolean;
    mirror: boolean;
    writer: boolean;
  };
}
export interface Policy {
  types?: string[];
  never?: string[];
  shadowOnly?: boolean;
  noQuiet?: boolean;
}
/** Why a team's rules keep this kind of action from being handed over, or null when they don't. A connected tool's own kind (`mcp.github.write`) answers to the general one (`mcp.write`). */
export function barred(pol: Policy | null | undefined, type: string): 'shadow' | 'list' | 'never' | null {
  if (!pol) return null;
  if (pol.shadowOnly) return 'shadow';
  const general = type.replace(/^mcp\.[a-z0-9_-]+\.(read|write)$/, 'mcp.$1');
  const has = (xs: string[]): boolean => xs.includes(type) || xs.includes(general);
  if (pol.types && !has(pol.types)) return 'list';
  return has(pol.never ?? []) ? 'never' : null;
}
export const FREE = {
  tools: 1,
  grants: 1,
  seals: 300,
  quiet: false,
  fullReport: false,
  mirror: false,
  writer: false,
} as const;
const ALL = {
  tools: null,
  grants: null,
  seals: null,
  quiet: true,
  fullReport: true,
  mirror: true,
  writer: true,
} as const;
export const FOUNDING_SEATS = 500;
/** A paid plan that failed to renew keeps working for seven days. A team's trial is paid once and is over on its day, whether or not anything has said so. */
const running = (x: any, now: number): boolean =>
  !!x &&
  x.plan &&
  x.plan !== 'free' &&
  !(x.cycle === 'once' && !(x.period_end && new Date(x.period_end).getTime() > now)) &&
  (x.status === 'active' ||
    x.status === 'trialing' ||
    (x.status === 'past_due' && x.grace_until && new Date(x.grace_until).getTime() > now));
const sizeFor = (seats: number | null): number => fits(seats ?? 1)?.size ?? MOST;
/** The size a team pays for now, or null while it pays for none. */
export async function sizeNow(t: Tx, c: Pick<Ctx, 'now'>, org: string): Promise<number | null> {
  const p = await t.one(sql`select * from plans where owner = ${org}`);
  return running(p, c.now()) ? sizeFor(p!.seats) : null;
}
/** What someone may use now. The trial of Pro is ours, not Stripe's, so it needs no card. */
export async function planOf(t: Tx, c: Pick<Ctx, 'now'>, user: string): Promise<Plan> {
  const p = await t.one(sql`select * from plans where owner = ${user}`);
  const o = await t.one(
    sql`select o.id, o.name, o.policy, m.role, p.plan, p.status, p.grace_until, p.period_end, p.seats, p.cycle, p.cancel_at_end, p.customer from org_members m join orgs o on o.id = m.org_id left join plans p on p.owner = o.id where m.user_id = ${user}`,
  );
  const now = c.now();
  const live = (x: any): boolean => running(x, now);
  const d = (v: any): string | null => (v ? new Date(v).toISOString() : null);
  const trialOn = !!p?.trial_until && new Date(p.trial_until).getTime() > now;
  const org = o
    ? { id: o.id, name: o.name, role: o.role, policy: (live(o) ? (o.policy ?? {}) : {}) as Policy }
    : null;
  const name: PlanName = live(o) ? 'team' : live(p) ? 'pro' : 'free';
  const src = name === 'team' ? o : p;
  const ends =
    name === 'team' && o!.cycle === 'once'
      ? d(o!.period_end)
      : name === 'free' && trialOn
        ? d(p!.trial_until)
        : null;
  return {
    name,
    trial: ends ? { ends } : null,
    grace: src?.status === 'past_due' ? d(src.grace_until) : null,
    periodEnd: d(src?.period_end),
    ending: !!src?.cancel_at_end,
    cycle: src?.cycle ?? null,
    size: name === 'team' ? sizeFor(o!.seats) : null,
    founding: !!p?.founding,
    customer: !!src?.customer,
    org,
    limits: name !== 'free' || trialOn ? { ...ALL, quiet: !org?.policy.noQuiet } : { ...FREE },
  };
}
/** Fourteen days of Pro when the second offer is earned: the day Pro starts to be worth something. Once per person. */
export async function startTrial(t: Tx, c: Pick<Ctx, 'now'>, user: string): Promise<boolean> {
  const p = await t.one(sql`select plan, trial_used from plans where owner = ${user}`);
  if (p?.trial_used || (p && p.plan !== 'free')) return false;
  await t.run(
    sql`insert into plans (owner, trial_until, trial_used) values (${user}, ${iso(c.now() + 14 * 86_400_000)}, true) on conflict (owner) do update set trial_until = excluded.trial_until, trial_used = true, updated_at = now()`,
  );
  return true;
}
export const savePlan = (
  t: Tx,
  owner: string,
  p: {
    plan: PlanName;
    status: string;
    cycle?: string | null;
    seats?: number | null;
    period_end?: string | null;
    cancel_at_end?: boolean;
    grace_until?: string | null;
    customer?: string | null;
    subscription?: string | null;
    founding?: boolean;
  },
): Promise<number> =>
  t.run(
    sql`insert into plans (owner, plan, status, cycle, seats, period_end, cancel_at_end, grace_until, customer, subscription, founding, paid_at) values (${owner}, ${p.plan}, ${p.status}, ${p.cycle ?? null}, ${p.seats ?? null}, ${p.period_end ?? null}, ${p.cancel_at_end ?? false}, ${p.grace_until ?? null}, ${p.customer ?? null}, ${p.subscription ?? null}, ${p.founding ?? false}, case when ${p.plan !== 'free' && p.status !== 'canceled'} then now() end) on conflict (owner) do update set paid_at = coalesce(plans.paid_at, excluded.paid_at), plan = excluded.plan, status = excluded.status, cycle = coalesce(excluded.cycle, plans.cycle), seats = coalesce(excluded.seats, plans.seats), period_end = coalesce(excluded.period_end, plans.period_end), cancel_at_end = excluded.cancel_at_end, grace_until = excluded.grace_until, customer = coalesce(excluded.customer, plans.customer), subscription = coalesce(excluded.subscription, plans.subscription), founding = case when ${p.founding !== undefined} then excluded.founding else plans.founding end, updated_at = now()`,
  );
