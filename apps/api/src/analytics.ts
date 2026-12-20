import { json, sql } from '@forenod/db';
import { metrics, type Scored } from '@forenod/model';
import { newId } from '@forenod/record';
import { groups, waiting, ACTIVE, PAYING } from './cohorts.ts';
import type { Ctx } from './env.ts';
import { faults } from './faults.ts';

/** What a page itself counts. Everything else is counted by the server, where it happens. */
export const SEEN = [
  'landing_view',
  'film_played',
  'try_command',
  'verify_used',
  'lookback_opened',
  'lookback_saved',
] as const;
export const NAMES = [
  ...SEEN,
  'game_start',
  'scene_choice',
  'game_complete',
  'record_saved',
  'share_clicked',
  'cli_init_started',
  'tool_connected',
  'first_sealed_prediction',
  'report_viewed',
  'offer_shown',
  'offer_accepted',
  'offer_declined',
  'auto_allowed',
  'rollback',
  'grant_revoked',
  'daily_play',
  'unasked_play',
  'more_play',
  'turn_play',
  'checkout_started',
  'subscription_active',
  'subscription_cancelled',
  'waitlist_joined',
  'duel_made',
  'duel_played',
  'learnt_past',
  'echo_lent',
  'echo_asked',
  'echo_ended',
  'friday_read',
] as const;
export type Name = (typeof NAMES)[number];
const KEYS = new Set([
  'ref',
  'price',
  'lang',
  'kind',
  'n',
  'called',
  'agent',
  'type',
  'level',
  'where',
  'version',
  'rehearsal',
]);

/**
 * Counting, kept in our own table: a name, a few short fields and no content. Nothing is written for a browser that
 * asks not to be tracked, or for somebody who said no in settings. PostHog gets the same, if it is switched on.
 */
export async function track(
  c: Ctx,
  name: Name,
  o: { user?: string; anon?: string; props?: Record<string, unknown> } = {},
): Promise<void> {
  if (c.quiet) return;
  const short = (v: unknown): boolean =>
    typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 64);
  const props = Object.fromEntries(Object.entries(o.props ?? {}).filter(([k, v]) => KEYS.has(k) && short(v)));
  try {
    if (
      o.user &&
      (await c.db.one(sql`select settings->>'analytics' as a from users where id = ${o.user}`))?.a === 'false'
    )
      return;
    await c.db.run(
      sql`insert into analytics (id, at, name, user_id, anon, props) values (${newId('ana')}, ${new Date(c.now())}, ${name}, ${o.user ?? null}, ${o.anon ?? null}, ${json(props)})`,
    );
  } catch {
    return;
  }
  const p = c.env.posthog;
  if (!p) return;
  const body = {
    api_key: p.key,
    event: name,
    distinct_id: o.user ?? o.anon ?? 'nobody',
    properties: { ...props, $process_person_profile: false },
  };
  c.after(
    c.fetch(`${p.host}/i/v0/e/`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
}

/** An offer counts as shown the first time the person's own page has it. */
export async function firstSeen(c: Ctx, user: string): Promise<void> {
  const seen = await c.db.as(user, (t) =>
    t.all(
      sql`update offers set shown_at = ${new Date(c.now())} where user_id = ${user} and status = 'open' and shown_at is null returning type, level, rehearsal`,
    ),
  );
  for (const o of seen)
    if (!o.rehearsal) await track(c, 'offer_shown', { user, props: { type: o.type, level: o.level } });
}

/** What each number should be (spec 19.3). The last two are the business plan's assumptions. */
export const AIMS = {
  rollbacksPer500: { under: 1 },
  offersAccepted: { over: 0.5 },
  grantsBack: { under: 0.1 },
  calibration: { under: 0.05 },
  gameToAccount: { over: 0.25 },
  activatedShare: { over: 0.35 },
  proShare: { over: 0.05 },
} as const;

/** The funnel and the health numbers of section 19, for the people who run this. */
export async function health(c: Ctx) {
  const now = c.now();
  const day = (d: number): Date => new Date(now - d * 86_400_000);
  const n = async (q: ReturnType<typeof sql>): Promise<number> => (await c.db.one(q))?.n ?? 0;
  const share = (a: number, b: number): number | null => (b ? a / b : null);

  const names = Object.fromEntries(
    (
      await c.db.all(
        sql`select name, count(*)::int as n, count(distinct coalesce(user_id, anon))::int as people from analytics where at > ${day(30)} group by name`,
      )
    ).map((r) => [r.name, { n: r.n, people: r.people }]),
  );
  const from = (
    await c.db.all(
      sql`select props->>'ref' as ref, count(*)::int as n from analytics where name = 'landing_view' and at > ${day(30)} and props->>'ref' is not null group by 1 order by n desc, 1 limit 12`,
    )
  ).map((r) => ({ ref: r.ref as string, n: r.n as number }));

  const players = await n(
    sql`select count(distinct user_id)::int as n from game_sessions where finished_at is not null and kind = 'onboarding'`,
  );
  const kept = await n(
    sql`select count(distinct s.user_id)::int as n from game_sessions s join users u on u.id = s.user_id where s.finished_at is not null and s.kind = 'onboarding' and not u.anonymous`,
  );
  const auto = await n(sql`select count(*)::int as n from decisions where auto and not rehearsal`);
  const back = await n(sql`select count(*)::int as n from rollbacks where not rehearsal`);
  const answered = await n(
    sql`select count(*)::int as n from offers where not rehearsal and status in ('accepted', 'declined')`,
  );
  const taken = await n(
    sql`select count(*)::int as n from offers where not rehearsal and status = 'accepted'`,
  );

  // a grant is judged once it has had its seven days, or as soon as it ends within them
  const g = (await c.db.one(
    sql`select count(*) filter (where created_at < ${day(7)} or gone)::int as n, count(*) filter (where gone)::int as back from (select created_at, coalesce(status in ('revoked', 'rolled_back') and ended_at < created_at + interval '7 days', false) as gone from grants where not rehearsal) x`,
  ))!;
  // people who have had their thirty days, or started properly within them
  const s = (await c.db.one(
    sql`select count(*) filter (where joined_at < ${day(30)} or active)::int as n, count(*) filter (where active)::int as active from (select joined_at, id in ${ACTIVE} as active from users where not anonymous) x`,
  ))!;
  // active people who have had their ninety days, or paid within them; a team's plan counts for everybody in it
  const p = (await c.db.one(
    sql`select count(*) filter (where joined_at < ${day(90)} or paid)::int as n, count(*) filter (where paid)::int as paid from (select u.joined_at, exists (select 1 from plans p where (p.owner = u.id or p.owner in (select org_id from org_members m where m.user_id = u.id)) and p.paid_at < u.joined_at + interval '90 days') as paid from users u where not u.anonymous and u.id in ${ACTIVE}) x`,
  ))!;

  // saved: questions answered under a grant this week, for people who took nothing back this week
  const savedThisWeek = await n(
    sql`select count(*)::int as n from decisions d where auto and not rehearsal and at > ${day(7)} and not exists (select 1 from rollbacks r where r.user_id = d.user_id and r.at > ${day(7)} and not r.rehearsal)`,
  );
  const activeThisWeek = await n(
    sql`select count(distinct user_id)::int as n from decisions where not rehearsal and at > ${day(7)}`,
  );

  return {
    people: await n(sql`select count(*)::int as n from users where not anonymous`),
    guests: await n(sql`select count(*)::int as n from users where anonymous`),
    waitlist: await n(sql`select count(*)::int as n from waitlist`),
    waiting: await waiting(c),
    connected: await n(sql`select count(distinct user_id)::int as n from devices where revoked_at is null`),
    activated: await n(sql`select count(*)::int as n from ${ACTIVE} x`),
    sealed: await n(
      sql`select count(*)::int as n from decisions where seal_id is not null and not rehearsal`,
    ),
    players,
    kept,
    auto,
    savedThisWeek,
    activeThisWeek,
    perActive: share(savedThisWeek, activeThisWeek),
    rollbacksPer500: auto ? (back / auto) * 500 : null,
    offersAccepted: share(taken, answered),
    grantsBack: share(g.back, g.n),
    gameToAccount: share(kept, players),
    activatedShare: share(s.active, s.n),
    proShare: share(p.paid, p.n),
    paying: await n(sql`select count(*)::int as n from users u where not u.anonymous and u.id in ${PAYING}`),
    ...(await guesses(c)),
    groups: await groups(c),
    faults: await faults(c),
    names,
    from,
  };
}

/**
 * How good the sealed guesses are, everybody's together (spec 9.4). Somebody in a sealed pilot is left out and only
 * counted: whoever runs this may be that person, and must not learn how well they are being guessed.
 */
async function guesses(c: Ctx) {
  const rows = await c.db.all(
    sql`select d.type, d.y, d.p, d.baseline, d.at, coalesce(u.settings->>'pilot' = 'true', false) or coalesce(u.settings->>'hide_p' = 'true', false) as blind, d.user_id from decisions d join users u on u.id = d.user_id where d.y is not null and d.p is not null and d.baseline is not null and d.sealed_by = 'server' and not d.auto and not d.rehearsal order by d.at desc limit 50000`,
  );
  const open = rows.filter((r) => !r.blind);
  const scored = (xs: any[]): Scored[] =>
    xs.map((r) => ({
      y: r.y ? 1 : 0,
      p: Number(r.p),
      b: Number(r.baseline),
      type: r.type,
      ts: new Date(r.at).getTime(),
    }));
  const m = open.length ? metrics(scored(open)) : null;
  const by = new Map<string, any[]>();
  for (const r of open) by.set(r.type, [...(by.get(r.type) ?? []), r]);
  const byType = [...by]
    .filter(([, xs]) => xs.length >= 20)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 12)
    .map(([type, xs]) => {
      const q = metrics(scored(xs), 400);
      return { type, n: q.n, right: q.accuracy, baseline: q.baseline, lift: q.lift, ci: q.ci };
    });
  return {
    calibration: m && m.n >= 100 ? m.calibration : null,
    lift: m ? { n: m.n, right: m.accuracy, baseline: m.baseline, bits: m.lift, ci: m.ci } : null,
    byType,
    blind: new Set(rows.filter((r) => r.blind).map((r) => r.user_id)).size,
  };
}
export type Health = Awaited<ReturnType<typeof health>>;
