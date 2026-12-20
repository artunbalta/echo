import { json, sql, type Tx } from '@forenod/db';
import {
  BAR,
  REHEARSAL,
  challenger,
  predict,
  reasons,
  signBundle,
  type OwnCounts,
  standing,
  tripsBreaker,
  type Bundle,
  type Grant,
  type Standing,
  type TypeRecord,
} from '@forenod/model';
import { HARD_NEVER_VERSION, canBeGranted, isKnownType } from '@forenod/taxonomy';
import { newId, opens, outcomeY, seal, short, type SealedPayload } from '@forenod/record';
import { z } from 'zod';
import { Fail, iso, type Ctx } from './env.ts';
import { write, type Entry } from './record.ts';
import { barred, planOf, startTrial, type Policy } from './plans.ts';
import { challengerFor, knownOf } from './person.ts';
import type { Settings, User } from './account.ts';
import { track } from './analytics.ts';

// What a computer may say about a request: kinds and sizes, never words. Anything else in the body is dropped here.
const id = (p: string) => z.string().regex(new RegExp(`^${p}_[0-9A-Za-z]{10,40}$`));
const type = z.string().max(64).refine(isKnownType, 'unknown type');
export const Features = z.object({
  action_type: type,
  reversibility: z.enum(['trivial', 'easy', 'hard', 'irreversible']),
  blast_radius: z.enum(['file', 'repo', 'machine', 'remote', 'other_people']),
  scope: z.enum(['repo', 'outside', 'home', 'system']),
  novelty: z.enum(['first_in_repo', 'seen', 'routine']),
  session_min: z.number().int().min(0).max(1440),
  prompts_before: z.number().int().min(0).max(100_000),
  prompt_streak: z.number().int().min(0).max(1000),
  tod: z.enum(['night', 'morning', 'afternoon', 'evening']),
  weekday: z.enum(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']),
  repo: z.string().regex(/^rh_[0-9a-f]{4,32}$/),
  size: z.enum(['xs', 's', 'm', 'l', 'xl']),
  files: z.number().int().max(100_000).optional(),
  agent: z.string().max(32).optional(),
  mode: z.string().max(32).optional(),
  helper: z.boolean().optional(),
});
export const AGENTS = ['claude_code', 'codex', 'cursor'] as const;
const agent = z.enum(AGENTS);
const at = z.string().datetime({ offset: true }).optional();
export const Ask = z.object({
  id: id('evt'),
  at,
  agent,
  agent_version: z.string().max(40).optional(),
  session: z
    .string()
    .regex(/^sh_[0-9a-f]{4,32}$/)
    .optional(),
  rehearsal: z.boolean().optional(),
  asked_by: z.enum(['guard']).optional(),
  request: z.object({
    type,
    types: z.array(type).min(1).max(20),
    never: z.string().max(32).nullable().optional(),
    shape: z.string().max(200).nullable().optional(),
    features: Features,
    text: z.string().max(500).optional(),
    repo_name: z.string().max(80).optional(),
  }),
});
export type Ask = z.infer<typeof Ask>;
const src = (a: { agent: string; agent_version?: string; session?: string }, device?: string | null) => ({
  agent: a.agent,
  ...(a.agent_version ? { agent_version: a.agent_version } : {}),
  ...(device ? { device } : {}),
  ...(a.session ? { session: a.session } : {}),
});
export const monthly = async (t: Tx, user: string, now: number): Promise<number> =>
  (await t.one(
    sql`select count(*)::int as n from decisions where user_id = ${user} and seal_id is not null and not rehearsal and not auto and at >= date_trunc('month', ${iso(now)}::timestamptz)`,
  ))!.n;
export const tools = async (t: Tx, user: string): Promise<string[]> =>
  (
    await t.all(
      sql`select agent, min(at) as first from decisions where user_id = ${user} and agent = any(${[...AGENTS]}) and not rehearsal group by agent order by first`,
    )
  ).map((r) => r.agent);
/** The free plan seals so many guesses a month and follows one tool, whoever locks the guess. */
async function over(
  t: Tx,
  user: string,
  L: { seals: number | null; tools: number | null } | null,
  ag: string,
  now: number,
): Promise<'month' | 'tools' | null> {
  if (!L) return null;
  if (L.seals !== null && (await monthly(t, user, now)) >= L.seals) return 'month';
  if (L.tools !== null) {
    const have = await tools(t, user);
    if (!have.slice(0, L.tools).includes(ag) && have.length >= L.tools) return 'tools';
  }
  return null;
}
export const ownCounts = (kn: { counts: Map<string, { s: number; n: number }> }): OwnCounts =>
  Object.fromEntries([...kn.counts].map(([k, v]) => [k, [v.s, v.n]]));
const noteOf = (a: Ask['request'], s: Settings): string | null => {
  const n = {
    ...(s.full_commands && a.text ? { text: a.text } : {}),
    ...(s.repo_names && a.repo_name ? { repo: a.repo_name } : {}),
  };
  return Object.keys(n).length ? JSON.stringify(n) : null;
};
async function row(
  t: Tx,
  u: User,
  a: Ask,
  device: string | null,
  now: number,
  o: { auto?: boolean; grant?: string | null; quiet?: boolean } = {},
): Promise<void> {
  await t.run(
    sql`insert into decisions (id, user_id, at, device_id, agent, session, repo, type, types, never, shape, features, rehearsal, asked_by, auto, grant_id, quiet, note) values (${a.id}, ${u.id}, ${iso(now)}, ${device}, ${a.agent}, ${a.session ?? null}, ${a.request.features.repo}, ${a.request.type}, ${json(a.request.types)}, ${a.request.never ?? null}, ${a.request.shape ?? null}, ${json(a.request.features)}, ${!!a.rehearsal}, ${a.asked_by ?? null}, ${!!o.auto}, ${o.grant ?? null}, ${!!o.quiet}, ${noteOf(a.request, u.settings)})`,
  );
}
const requestEntry = (a: Ask, device: string | null, more: Record<string, unknown> = {}): Entry => ({
  id: a.id,
  type: 'agent.request',
  source: src(a, device),
  data: {
    action_type: a.request.type,
    ...(a.request.types.length > 1 ? { types: a.request.types } : {}),
    ...(a.request.never ? { never: a.request.never } : {}),
    shape: a.request.shape ?? null,
    features: a.request.features,
    ...(a.at ? { at: a.at } : {}),
    ...(a.rehearsal ? { rehearsal: true } : {}),
    ...(a.asked_by ? { asked_by: a.asked_by } : {}),
    ...more,
  },
});

/** The heart of it: an agent is about to ask. Guess, lock the guess, and only then let the answer happen. */
export async function sealRequest(
  c: Ctx,
  u: User,
  device: string | null,
  a: Ask,
): Promise<{
  request: string;
  seal_id: string | null;
  commitment: string | null;
  p?: number;
  guess?: string;
  recommendation: 'ask';
  skipped?: string;
}> {
  // a plan and an organisation are not the person's own rows, so they are read before stepping into their view
  const L = a.rehearsal ? null : (await planOf(c.db, c, u.id)).limits;
  const out = await c.db.as(u.id, async (t) => {
    const have = await t.one(
      sql`select d.id, d.seal_id, s.commitment, d.p, d.guess from decisions d left join seals s on s.id = d.seal_id where d.id = ${a.id}`,
    );
    if (have)
      return {
        request: a.id,
        seal_id: have.seal_id,
        commitment: have.commitment,
        p: have.p,
        guess: have.guess,
        again: true,
      };
    const now = c.now();
    const skip = await over(t, u.id, L, a.agent, now);
    await row(t, u, a, device, now);
    if (skip) {
      await write(t, c, u.id, [
        requestEntry(a, device),
        { type: 'prediction.skipped', source: src(a, device), data: { request: a.id, why: skip } },
      ]);
      return { request: a.id, seal_id: null, commitment: null, skipped: skip };
    }
    const kn = await knownOf(t, u.id, !!a.rehearsal);
    const pr = predict(a.request.types, a.request.features, kn.post, kn.person, kn.k);
    const fit = a.rehearsal ? null : await challengerFor(t, u.id, kn);
    const ch = fit ? challenger.ask(fit, a.request.types, a.request.features) : null;
    const payload: SealedPayload = {
      seal_id: newId('seal'),
      request: a.id,
      model: 'v0.1',
      p: pr.p,
      guess: pr.guess,
      recommendation: 'ask',
      baseline_rule_p: pr.baseline,
      why: reasons(a.request.types, a.request.features, kn.post, ownCounts(kn)),
      ...(ch !== null ? { challenger: { model: challenger.CHALLENGER, p: ch } } : {}),
      created_at: iso(now),
    };
    const s = seal(payload);
    await t.run(
      sql`insert into seals (id, user_id, kind, ref, commitment, salt, payload, created_at) values (${payload.seal_id}, ${u.id}, 'agent', ${a.id}, ${s.commitment}, ${s.salt}, ${json(payload)}, ${iso(now)})`,
    );
    await t.run(
      sql`update decisions set seal_id = ${payload.seal_id}, sealed_by = 'server', p = ${pr.p}, baseline = ${pr.baseline}, guess = ${pr.guess}, challenger_p = ${ch} where id = ${a.id}`,
    );
    await write(t, c, u.id, [
      requestEntry(a, device),
      {
        type: 'prediction.sealed',
        source: src(a, device),
        data: { seal_id: payload.seal_id, request: a.id, commitment: s.commitment, sealed_by: 'server' },
      },
    ]);
    return { request: a.id, seal_id: payload.seal_id, commitment: s.commitment, p: pr.p, guess: pr.guess };
  });
  if (!('again' in out))
    c.bus.send(u.id, {
      kind: 'sealed',
      id: out.request,
      type: a.request.type,
      shape: a.request.shape ?? null,
      agent: a.agent,
      commitment: out.commitment,
      short: out.commitment ? short(out.commitment) : null,
      skipped: out.skipped ?? null,
      rehearsal: !!a.rehearsal,
    });
  const blind = u.settings.pilot || u.settings.hide_p;
  return {
    request: out.request,
    seal_id: out.seal_id,
    commitment: out.commitment,
    ...(blind || out.p === undefined || out.p === null ? {} : { p: out.p, guess: out.guess! }),
    recommendation: 'ask',
    ...(out.skipped ? { skipped: out.skipped } : {}),
  };
}

const Outcome = z.enum(['approved', 'approved_always', 'rejected', 'interrupted', 'modified', 'unknown']);
export const Batch = z.object({
  events: z
    .array(
      z.object({
        id: id('evt'),
        type: z.string().max(40),
        at,
        agent: agent.optional(),
        agent_version: z.string().max(40).optional(),
        session: z
          .string()
          .regex(/^sh_[0-9a-f]{4,32}$/)
          .optional(),
        data: z.record(z.string(), z.unknown()),
      }),
    )
    .min(1)
    .max(200),
});
const Local = z.object({
  ask: Ask,
  seal: z.object({ id: id('seal'), commitment: z.string().regex(/^[0-9a-f]{64}$/) }).optional(),
  auto: z
    .object({
      grants: z.array(id('grt')).min(1).max(20),
      p: z.number().min(0).max(1),
      baseline: z.number().min(0).max(1),
      quiet: z.boolean().optional(),
    })
    .optional(),
  /** the free plan's month was full, so no guess was locked */ skipped: z.literal('month').optional(),
  /** an answer given by a grant is opened as soon as it is locked */ open: z
    .object({ salt: z.string().regex(/^[0-9a-f]{32}$/), payload: z.record(z.string(), z.unknown()) })
    .optional(),
});
const Done = z.object({
  request: id('evt'),
  outcome: Outcome,
  rt_ms: z.number().int().min(0).max(86_400_000).nullable().optional(),
  by: z.enum(['event', 'transcript', 'interrupt', 'stop', 'guess', 'mcp']).optional(),
  seal: z
    .object({
      id: id('seal'),
      salt: z.string().regex(/^[0-9a-f]{32}$/),
      payload: z.record(z.string(), z.unknown()),
    })
    .optional(),
});
export type Item = z.infer<typeof Batch>['events'][number];

/** Events from a computer, in the order they happened there. Sending the same one twice changes nothing. */
export async function takeEvents(
  c: Ctx,
  u: User,
  device: string | null,
  items: Item[],
): Promise<{ accepted: string[]; dropped: { id: string; why: string }[] }> {
  const accepted: string[] = [],
    dropped: { id: string; why: string }[] = [];
  for (const e of items) {
    try {
      await one(c, u, device, e);
      accepted.push(e.id);
    } catch (x) {
      if (x instanceof Fail || x instanceof z.ZodError)
        dropped.push({ id: e.id, why: x instanceof Fail ? x.code : 'invalid' });
      else throw x;
    }
  }
  return { accepted, dropped };
}
async function one(c: Ctx, u: User, device: string | null, e: Item): Promise<void> {
  const s = {
    agent: e.agent ?? 'cli',
    ...(e.agent_version ? { agent_version: e.agent_version } : {}),
    ...(device ? { device } : {}),
    ...(e.session ? { session: e.session } : {}),
  };
  const d = e.data as any;
  switch (e.type) {
    case 'agent.request': {
      // a guess locked on the computer, because the server could not be reached or a grant answered at once
      const x = Local.parse(d);
      const a = { ...x.ask, id: e.id };
      if (x.open && !(x.seal && x.auto && opens(x.seal.commitment, x.open.salt, x.open.payload)))
        throw new Fail(400, 'seal_mismatch');
      const L = a.rehearsal || x.auto ? null : (await planOf(c.db, c, u.id)).limits;
      const r = await c.db.as(u.id, async (t) => {
        if (await t.one(sql`select id from decisions where id = ${a.id}`)) return null;
        const now = c.now();
        const g = x.auto ? await t.all(sql`select * from grants where id = any(${x.auto.grants})`) : [];
        await row(t, u, a, device, now, {
          auto: !!x.auto,
          grant: x.auto?.grants[0] ?? null,
          quiet: !!x.auto?.quiet,
        });
        const ev: Entry[] = [requestEntry(a, device)];
        const skip = x.skipped ?? (x.seal ? await over(t, u.id, L, a.agent, now) : null);
        if (skip) ev.push({ type: 'prediction.skipped', source: s, data: { request: a.id, why: skip } });
        else if (x.seal) {
          const open = x.open ?? null;
          ev.push({
            type: 'prediction.sealed',
            source: s,
            data: { seal_id: x.seal.id, request: a.id, commitment: x.seal.commitment, sealed_by: 'local' },
          });
          await t.run(
            sql`insert into seals (id, user_id, kind, ref, commitment, sealed_by, created_at, salt, payload, opened_at) values (${x.seal.id}, ${u.id}, 'agent', ${a.id}, ${x.seal.commitment}, 'local', ${iso(now)}, ${open?.salt ?? null}, ${open ? json(open.payload) : null}, ${open ? iso(now) : null}) on conflict (id) do nothing`,
          );
          await t.run(
            sql`update decisions set seal_id = ${x.seal.id}, sealed_by = 'local' where id = ${a.id}`,
          );
        }
        let odd = false;
        if (x.auto) {
          odd =
            !a.request.types.every(canBeGranted) ||
            g.length !== x.auto.grants.length ||
            g.some((q) => q.status === 'revoked' && new Date(q.ended_at).getTime() < now - 48 * 3_600_000) ||
            !a.request.types.every((k) => g.some((q) => q.type === k));
          ev.push({
            type: 'auto.allowed',
            source: s,
            data: {
              request: a.id,
              grants: x.auto.grants,
              action_type: a.request.type,
              p: x.auto.p,
              ...(odd ? { unexpected: true } : {}),
            },
          });
          if (x.open)
            ev.push({
              type: 'prediction.revealed',
              source: s,
              data: { seal_id: x.seal!.id, salt: x.open.salt, payload: x.open.payload },
            });
          await t.run(
            sql`update decisions set p = ${x.auto.p}, baseline = ${x.auto.baseline}, guess = 'approve', outcome = 'auto', status = 'resolved', resolved_at = ${iso(now)} where id = ${a.id}`,
          );
        }
        await write(t, c, u.id, ev);
        if (odd) await endGrants(t, c, u.id, x.auto!.grants, 'unexpected');
        return { auto: !!x.auto, odd };
      });
      if (r?.auto && !a.rehearsal)
        c.after(track(c, 'auto_allowed', { user: u.id, props: { type: a.request.type, agent: a.agent } }));
      if (r)
        c.bus.send(u.id, {
          kind: r.auto ? 'auto' : 'sealed',
          id: a.id,
          type: a.request.type,
          shape: a.request.shape ?? null,
          agent: a.agent,
          commitment: x.seal?.commitment ?? null,
          short: x.seal ? short(x.seal.commitment) : null,
          rehearsal: !!a.rehearsal,
          quiet: !!x.auto?.quiet,
        });
      return;
    }
    case 'agent.outcome':
      return void (await settle(c, u, Done.parse(d), s, e.id, e.at));
    case 'auto.feedback': {
      const x = z.object({ request: id('evt'), verdict: z.enum(['wrong', 'kept', 'reverted']) }).parse(d);
      return void (await feedback(c, u, x.request, x.verdict, s, e.id));
    }
    case 'agent.ran': {
      const x = z
        .object({ action_type: type, shape: z.string().max(200).nullable().optional(), features: Features })
        .parse(d);
      await c.db.as(u.id, async (t) => {
        if (await t.one(sql`select id from ran_items where id = ${e.id}`)) return;
        await t.run(
          sql`insert into ran_items (id, user_id, at, agent, type, shape, features) values (${e.id}, ${u.id}, ${iso(c.now())}, ${s.agent}, ${x.action_type}, ${x.shape ?? null}, ${json(x.features)})`,
        );
        await write(t, c, u.id, [
          { id: e.id, type: 'agent.ran', source: s, data: { ...x, ...(e.at ? { at: e.at } : {}) } },
        ]);
      });
      return;
    }
    case 'agent.context': {
      const x = z
        .object({
          day: z.string().regex(/^\d{4}-\d\d-\d\d$/),
          counts: z.record(type, z.number().int().min(1).max(100_000)),
          /** auto mode said no by itself */ refused: z
            .record(type, z.number().int().min(1).max(100_000))
            .optional(),
          mode: z.string().max(32).optional(),
        })
        .parse(d);
      if (Object.keys(x.counts).length > 80 || Object.keys(x.refused ?? {}).length > 80)
        throw new Fail(400, 'too_many');
      await c.db.as(u.id, async (t) => {
        if (await t.one(sql`select id from events where id = ${e.id}`)) return;
        for (const [k, n] of Object.entries(x.counts))
          await t.run(
            sql`insert into ran (user_id, day, agent, type, n) values (${u.id}, ${x.day}, ${s.agent}, ${k}, ${n}) on conflict (user_id, day, agent, type) do update set n = ran.n + excluded.n`,
          );
        await write(t, c, u.id, [{ id: e.id, type: 'agent.context', source: s, data: x }]);
      });
      c.bus.send(u.id, { kind: 'ran', counts: x.counts, agent: s.agent, mode: x.mode ?? null });
      return;
    }
    case 'guard.asked': {
      const x = z
        .object({
          request: id('evt').optional(),
          action_type: type,
          why: z.enum(['always', 'predicted', 'learning']),
        })
        .parse(d);
      await add(c, u.id, { id: e.id, type: 'guard.asked', source: s, data: x });
      return;
    }
    case 'grant.revoked': {
      const x = z.object({ type: z.string().max(64) }).parse(d);
      await revoke(c, u, x.type, 'cli');
      return;
    }
    case 'mode.changed': {
      const x = z
        .object({
          paused: z.boolean(),
          until: z.string().datetime({ offset: true }).nullable().optional(),
          record: z.boolean().optional(),
        })
        .parse(d);
      await pause(c, u, x.paused, x.until ?? null, s, e.id);
      return;
    }
    default:
      throw new Fail(400, 'unknown_event');
  }
}
const add = (c: Ctx, user: string, x: Entry): Promise<unknown> =>
  c.db.as(user, async (t) => {
    if (!(await t.one(sql`select id from events where id = ${x.id ?? ''}`))) await write(t, c, user, [x]);
  });

/** The answer arrived. Open the envelope, then see what it changes. */
export async function settle(
  c: Ctx,
  u: User,
  x: z.infer<typeof Done>,
  s: { agent: string },
  eid?: string,
  when?: string,
): Promise<{ hit: boolean | null; guess: string | null }> {
  const rules = (await planOf(c.db, c, u.id)).org?.policy;
  const r = await c.db.as(u.id, async (t) => {
    const d = await t.one(sql`select * from decisions where id = ${x.request} for update`);
    if (!d) throw new Fail(404, 'unknown_request');
    if (d.status === 'resolved') return null;
    const y = outcomeY(x.outcome);
    const now = iso(c.now());
    const sl = d.seal_id ? await t.one(sql`select * from seals where id = ${d.seal_id}`) : null;
    let salt = sl?.salt,
      payload = sl?.payload as SealedPayload | undefined;
    if (sl && sl.sealed_by === 'local' && x.seal) {
      if (x.seal.id !== sl.id || !opens(sl.commitment, x.seal.salt, x.seal.payload))
        throw new Fail(400, 'seal_mismatch');
      salt = x.seal.salt;
      payload = x.seal.payload as unknown as SealedPayload;
      await t.run(sql`update seals set salt = ${salt}, payload = ${json(payload)} where id = ${sl.id}`);
    }
    const p = d.p ?? payload?.p ?? null;
    const guess = d.guess ?? payload?.guess ?? null;
    await t.run(
      sql`update decisions set status = 'resolved', outcome = ${x.outcome}, y = ${y}, rt_ms = ${x.rt_ms ?? null}, resolved_at = ${now}, p = ${p}, baseline = ${d.baseline ?? payload?.baseline_rule_p ?? null}, guess = ${guess} where id = ${d.id}`,
    );
    const ev: Entry[] = [
      {
        id: eid,
        type: 'agent.outcome',
        source: s,
        data: {
          request: d.id,
          ...(d.seal_id ? { seal_id: d.seal_id } : {}),
          action_type: d.type,
          outcome: x.outcome,
          rt_ms: x.rt_ms ?? null,
          ...(x.by ? { by: x.by } : {}),
          ...(when ? { at: when } : {}),
          ...(d.rehearsal ? { rehearsal: true } : {}),
        },
      },
    ];
    if (salt && payload) {
      ev.push({ type: 'prediction.revealed', source: s, data: { seal_id: sl!.id, salt, payload } });
      await t.run(sql`update seals set opened_at = ${now} where id = ${sl!.id}`);
    }
    for (const q of await t.all(
      sql`select * from seals where ref = ${d.id} and kind = 'llm' and opened_at is null`,
    )) {
      ev.push({
        type: 'prediction.revealed',
        source: { agent: 'baseline' },
        data: { seal_id: q.id, salt: q.salt, payload: q.payload },
      });
      await t.run(sql`update seals set opened_at = ${now} where id = ${q.id}`);
    }
    await write(t, c, u.id, ev);
    // saying no to something that was handed over takes it back
    if (y === 0) {
      const g = await t.one(
        sql`select * from grants where user_id = ${u.id} and type = ${d.type} and agent = ${d.agent} and rehearsal = ${d.rehearsal} and status = 'active'`,
      );
      if (g) await rollback(t, c, u, g, 'rejected');
    }
    const made = await offers(t, c, u, d.rehearsal, rules);
    return { d, y, guess, p, hit: y === null || !guess ? null : (guess === 'approve' ? 1 : 0) === y, made };
  });
  if (!r) return { hit: null, guess: null };
  c.bus.send(u.id, {
    kind: 'opened',
    id: x.request,
    type: r.d.type,
    shape: r.d.shape,
    outcome: x.outcome,
    ...(u.settings.pilot
      ? { guess: null, hit: null, p: null }
      : { guess: r.guess, hit: r.hit, p: u.settings.hide_p ? null : r.p }),
    rt_ms: x.rt_ms ?? null,
    rehearsal: r.d.rehearsal,
  });
  for (const o of r.made)
    c.bus.send(u.id, { kind: 'offer', id: o.id, type: o.type, level: o.level, rehearsal: r.d.rehearsal });
  return u.settings.pilot ? { hit: null, guess: null } : { hit: r.hit, guess: r.guess };
}

/** Where each type stands, by the rules for earning autonomy. */
export async function standings(
  t: Tx,
  c: Pick<Ctx, 'now'>,
  u: User,
  rehearsal = false,
): Promise<
  (Standing & {
    record: TypeRecord;
    agent: string;
    grant: any | null;
    offer: any | null;
    /** the tool where this is handed over already */ from: string | null;
    /** the person told the tool itself not to ask about some of these again */ native: boolean;
  })[]
> {
  // a practice folder lasts a day, and the next one starts from nothing
  const start = iso(rehearsal ? c.now() - 86_400_000 : 0);
  const rows = await t.all(
    sql`select type, agent, y, p, sealed_by, outcome, at, resolved_at from decisions where user_id = ${u.id} and not auto and y is not null and rehearsal = ${rehearsal} and at >= ${start} order by at`,
  );
  const kn = await knownOf(t, u.id, rehearsal);
  const grants = await t.all(
    sql`select * from grants where user_id = ${u.id} and rehearsal = ${rehearsal} and status in ('active', 'paused')`,
  );
  const open = await t.all(
    sql`select * from offers where user_id = ${u.id} and rehearsal = ${rehearsal} and status = 'open'`,
  );
  const backs = await t.all(
    sql`select type, at from rollbacks where user_id = ${u.id} and rehearsal = ${rehearsal} order by at`,
  );
  const bar = rehearsal ? REHEARSAL : BAR;
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: u.tz || 'UTC' });
  const all = {
    firstAt: rows[0] ? new Date(rows[0].at).getTime() : null,
    n: rows.length,
    now: c.now(),
    paused: !!u.settings.paused && !rehearsal,
  };
  const by = new Map<string, any[]>();
  for (const r of rows) {
    const k = `${r.agent}|${r.type}`;
    by.set(k, [...(by.get(k) ?? []), r]);
  }
  for (const g of grants) if (!by.has(`${g.agent}|${g.type}`)) by.set(`${g.agent}|${g.type}`, []);
  const auto = await t.all(
    sql`select type, agent, at from decisions where user_id = ${u.id} and auto and rehearsal = ${rehearsal}`,
  );
  return [...by].map(([k, xs]) => {
    const [ag, ty] = k.split('|') as [string, string];
    const g = grants.find((x) => x.type === ty && x.agent === ag) ?? null;
    const rb = backs.filter((b) => b.type === ty).at(-1);
    const rbAt = rb ? new Date(rb.at).getTime() : undefined;
    const since = g
      ? auto.filter((a) => a.type === ty && a.agent === ag && new Date(a.at) >= new Date(g.created_at))
          .length + xs.filter((x) => x.y && new Date(x.at) >= new Date(g.created_at)).length
      : 0;
    const from = g
      ? null
      : ((grants.find((x) => x.type === ty && x.agent !== ag && x.status === 'active')?.agent as
          string | undefined) ?? null);
    let streak = 0;
    if (rbAt)
      for (
        let i = xs.length - 1;
        i >= 0 && xs[i].y && new Date(xs[i].resolved_at ?? xs[i].at).getTime() > rbAt;
        i--
      )
        streak++;
    const record: TypeRecord = {
      type: ty,
      ys: xs.map((x) => x.y),
      hits: xs.filter((x) => x.p !== null && x.sealed_by).map((x) => (x.p >= 0.5 ? 1 : 0) === x.y),
      days: xs.map((x) => fmt.format(new Date(x.at))),
      post: kn.post[ty] ?? [1, 1],
      plain: kn.plain[ty] ?? [1, 1],
      level: g?.status === 'active' ? g.level : 'ask',
      ...(rbAt !== undefined ? { rolledBackAt: rbAt, streakSince: streak } : {}),
      since,
      ...(from ? { elsewhere: true } : {}),
    };
    return {
      ...standing(record, all, bar),
      record,
      agent: ag,
      grant: g,
      offer: open.find((o) => o.type === ty && o.agent === ag) ?? null,
      from,
      native: xs.some((x) => x.outcome === 'approved_always'),
    };
  });
}
async function offers(t: Tx, c: Ctx, u: User, rehearsal: boolean, rules?: Policy | null): Promise<any[]> {
  if (!rehearsal && u.settings.pilot) return []; // an offer would tell somebody in a sealed study how well they are being guessed
  const st = await standings(t, c, u, rehearsal);
  const made: any[] = [];
  const now = iso(c.now());
  for (const s of st) {
    const no = rehearsal ? null : barred(rules, s.type);
    if (s.offer && (!s.ready || no)) {
      await t.run(sql`update offers set status = 'withdrawn', decided_at = ${now} where id = ${s.offer.id}`);
      continue;
    }
    if (no || !s.ready || s.offer || !s.next || s.next === 'ask') continue;
    if (s.next === 'act_quietly' && rehearsal) continue;
    if (!rehearsal && u.settings.never_offer?.includes(s.type)) continue;
    const last = await t.one(
      sql`select decided_at, evidence from offers where user_id = ${u.id} and type = ${s.type} and agent = ${s.agent} and rehearsal = ${rehearsal} and status = 'declined' order by decided_at desc limit 1`,
    );
    if (
      last &&
      (c.now() - new Date(last.decided_at).getTime() < 14 * 86_400_000 ||
        s.record.ys.length - (last.evidence?.n ?? 0) < 10) &&
      !rehearsal
    )
      continue;
    const o = {
      id: newId('off'),
      type: s.type,
      agent: s.agent,
      level: s.next,
      evidence: {
        n: s.record.ys.length,
        yes: s.record.ys.filter(Boolean).length,
        days: new Set(s.record.days).size,
        right: s.record.hits.filter(Boolean).length,
        of: s.record.hits.length,
        q05: Math.round(s.q05 * 1000) / 1000,
        ...(s.from ? { from: s.from } : {}),
      },
    };
    await t.run(
      sql`insert into offers (id, user_id, type, agent, level, rehearsal, evidence, created_at) values (${o.id}, ${u.id}, ${o.type}, ${o.agent}, ${o.level}, ${rehearsal}, ${json(o.evidence)}, ${now})`,
    );
    await write(t, c, u.id, [
      {
        type: 'offer.made',
        data: {
          offer: o.id,
          action_type: o.type,
          agent: o.agent,
          level: o.level,
          ...o.evidence,
          ...(rehearsal ? { rehearsal: true } : {}),
        },
      },
    ]);
    made.push(o);
  }
  if (made.length && !rehearsal) {
    const n = (await t.one(
      sql`select count(*)::int as n from offers where user_id = ${u.id} and not rehearsal`,
    ))!.n;
    if (n >= 2) c.after(startTrial(c.db, c, u.id));
  }
  return made;
}
const endGrants = async (t: Tx, c: Ctx, user: string, ids: string[], why: string): Promise<void> => {
  await t.run(
    sql`update grants set status = 'revoked', ended_at = ${iso(c.now())}, end_reason = ${why} where user_id = ${user} and id = any(${ids})`,
  );
  for (const g of ids) await write(t, c, user, [{ type: 'grant.revoked', data: { grant: g, why } }]);
};
async function rollback(t: Tx, c: Ctx, u: User, g: any, why: string): Promise<void> {
  const now = c.now();
  await t.run(
    sql`update grants set status = 'rolled_back', ended_at = ${iso(now)}, end_reason = ${why} where id = ${g.id}`,
  );
  await t.run(
    sql`insert into rollbacks (id, user_id, type, grant_id, why, rehearsal, at) values (${newId('rbk')}, ${u.id}, ${g.type}, ${g.id}, ${why}, ${g.rehearsal}, ${iso(now)})`,
  );
  await t.run(
    sql`update offers set status = 'withdrawn', decided_at = ${iso(now)} where user_id = ${u.id} and type = ${g.type} and status = 'open' and rehearsal = ${g.rehearsal}`,
  );
  await write(t, c, u.id, [{ type: 'grant.rolled_back', data: { grant: g.id, action_type: g.type, why } }]);
  c.bus.send(u.id, { kind: 'rolled_back', type: g.type, why, rehearsal: g.rehearsal });
  if (g.rehearsal) return;
  c.after(track(c, 'rollback', { user: u.id, props: { type: g.type } }));
  const rb = (
    await t.all(sql`select at from rollbacks where user_id = ${u.id} and not rehearsal order by at`)
  ).map((r) => new Date(r.at).getTime());
  const resumed = u.settings.keep ? Date.parse(u.settings.keep) : 0;
  if (
    tripsBreaker(
      rb.filter((x) => x > resumed),
      now,
    ) &&
    !u.settings.paused
  ) {
    const s = { ...u.settings, paused: { why: 'breaker' as const, until: null } };
    u.settings = s;
    await t.run(sql`update users set settings = ${json(s)} where id = ${u.id}`);
    await write(t, c, u.id, [{ type: 'mode.changed', data: { paused: true, why: 'breaker' } }]);
    c.bus.send(u.id, { kind: 'paused', why: 'breaker' });
  }
}
/** "That was wrong." The grant behind it ends at once. */
export async function feedback(
  c: Ctx,
  u: User,
  request: string,
  verdict: 'wrong' | 'kept' | 'reverted',
  s: { agent: string } = { agent: 'web' },
  eid?: string,
): Promise<{ type: string; rolledBack: boolean }> {
  return c.db.as(u.id, async (t) => {
    const d = await t.one(sql`select * from decisions where id = ${request} for update`);
    if (!d || !d.auto) throw new Fail(404, 'unknown_request');
    if (d.feedback === verdict) return { type: d.type, rolledBack: false };
    await t.run(sql`update decisions set feedback = ${verdict} where id = ${d.id}`);
    await write(t, c, u.id, [
      { id: eid, type: 'auto.feedback', source: s, data: { request: d.id, verdict, action_type: d.type } },
    ]);
    if (verdict === 'kept') return { type: d.type, rolledBack: false };
    const g = await t.one(
      sql`select * from grants where user_id = ${u.id} and type = ${d.type} and agent = ${d.agent} and rehearsal = ${d.rehearsal} and status in ('active', 'paused')`,
    );
    if (g) await rollback(t, c, u, g, verdict);
    return { type: d.type, rolledBack: !!g };
  });
}
/** The projects an offer rests on, so that it can be accepted for those alone. Names only where the person lets names leave the computer. */
export async function withRepos(t: Tx, user: string, offers: any[]): Promise<any[]> {
  const out: any[] = [];
  for (const o of offers) {
    if (o.rehearsal || o.level !== 'act_and_tell') {
      out.push(o);
      continue;
    }
    const rs = await t.all(
      sql`select repo, count(*)::int as n, max(note) as note from decisions where user_id = ${user} and type = ${o.type} and agent = ${o.agent} and y = 1 and not auto and not rehearsal and repo is not null group by repo order by count(*) desc limit 12`,
    );
    out.push({
      ...o,
      repos: rs.map((r) => ({ id: r.repo as string, n: r.n as number, name: nameIn(r.note) })),
    });
  }
  return out;
}
export const nameIn = (note: string | null): string | null => {
  try {
    return (JSON.parse(note ?? '{}') as { repo?: string }).repo ?? null;
  } catch {
    return null;
  }
};
export const Terms = z.object({
  /** only these projects */ repos: z
    .array(z.string().regex(/^rh_[0-9a-f]{4,32}$/))
    .min(1)
    .max(40)
    .optional(),
  /** it ends by itself after so many days */ days: z.number().int().min(1).max(365).optional(),
});
export async function accept(
  c: Ctx,
  u: User,
  offer: string,
  terms: z.infer<typeof Terms> = {},
): Promise<{ grant: string; type: string; level: string }> {
  const plan = await planOf(c.db, c, u.id);
  const r = await c.db.as(u.id, async (t) => {
    const o = await t.one(sql`select * from offers where id = ${offer} for update`);
    if (!o || o.status !== 'open') throw new Fail(404, 'offer_gone', 'This offer is not open any more.');
    if (!canBeGranted(o.type)) throw new Fail(403, 'never', 'This is never automated.');
    const no = o.rehearsal ? null : barred(plan.org?.policy, o.type);
    if (no)
      throw new Fail(
        403,
        'policy',
        `${plan.org!.name} ${no === 'shadow' ? 'keeps Forenod in shadow mode' : no === 'list' ? 'does not allow this one' : 'never allows this one'}.`,
      );
    const now = iso(c.now());
    if (o.level === 'act_quietly') {
      if (!plan.limits.quiet) throw new Fail(402, 'plan', 'Acting quietly is part of Pro.');
      const g = await t.one(
        sql`select * from grants where user_id = ${u.id} and type = ${o.type} and agent = ${o.agent} and status = 'active' and not rehearsal`,
      );
      if (!g) throw new Fail(404, 'offer_gone');
      await t.run(sql`update grants set level = 'act_quietly', quiet_at = ${now} where id = ${g.id}`);
      await t.run(sql`update offers set status = 'accepted', decided_at = ${now} where id = ${o.id}`);
      await write(t, c, u.id, [
        {
          type: 'offer.accepted',
          source: { agent: 'web' },
          data: { offer: o.id, action_type: o.type, level: o.level },
        },
        {
          type: 'grant.level',
          source: { agent: 'web' },
          data: { grant: g.id, action_type: o.type, level: 'act_quietly' },
        },
      ]);
      return { grant: g.id as string, type: o.type as string, level: o.level as string };
    }
    if (!o.rehearsal && plan.limits.grants !== null) {
      const n = (await t.one(
        sql`select count(*)::int as n from grants where user_id = ${u.id} and status = 'active' and not rehearsal`,
      ))!.n;
      if (n >= plan.limits.grants)
        throw new Fail(402, 'plan', 'The free plan keeps one action on at a time.');
    }
    const g = newId('grt');
    const min_p = Math.min(0.99, Math.max(0.9, u.settings.min_p ?? 0.9));
    const exp = o.rehearsal
      ? iso(c.now() + 86_400_000)
      : terms.days
        ? iso(c.now() + terms.days * 86_400_000)
        : null;
    const scope = terms.repos && !o.rehearsal ? [...new Set(terms.repos)].sort() : '*';
    if (scope !== '*') {
      const seen = new Set(
        (
          await t.all(
            sql`select distinct repo from decisions where user_id = ${u.id} and agent = ${o.agent} and repo = any(${scope})`,
          )
        ).map((r) => r.repo),
      );
      if (scope.some((r) => !seen.has(r)))
        throw new Fail(400, 'unknown_repo', 'Forenod has not seen that project yet.');
    }
    await t.run(
      sql`insert into grants (id, user_id, type, level, agent, scope, min_p, rehearsal, created_at, offer_id, expires_at) values (${g}, ${u.id}, ${o.type}, 'act_and_tell', ${o.agent}, ${json(scope)}, ${o.rehearsal ? 0.5 : min_p}, ${o.rehearsal}, ${now}, ${o.id}, ${exp})`,
    );
    await t.run(sql`update offers set status = 'accepted', decided_at = ${now} where id = ${o.id}`);
    await write(t, c, u.id, [
      {
        type: 'offer.accepted',
        source: { agent: 'web' },
        data: { offer: o.id, action_type: o.type, level: o.level },
      },
      {
        type: 'grant.created',
        source: { agent: 'web' },
        data: {
          grant: g,
          action_type: o.type,
          agent: o.agent,
          level: 'act_and_tell',
          scope,
          min_p: o.rehearsal ? 0.5 : min_p,
          ...(exp ? { expires_at: exp } : {}),
          ...(o.rehearsal ? { rehearsal: true } : {}),
        },
      },
    ]);
    return { grant: g, type: o.type as string, level: 'act_and_tell' };
  });
  c.bus.send(u.id, { kind: 'granted', type: r.type, level: r.level });
  return r;
}
export const decline = (c: Ctx, u: User, offer: string, never = false): Promise<void> =>
  c.db.as(u.id, async (t) => {
    const o = await t.one(
      sql`update offers set status = 'declined', decided_at = ${iso(c.now())} where id = ${offer} and status = 'open' returning type, level, rehearsal`,
    );
    if (!o) throw new Fail(404, 'offer_gone');
    if (never && !o.rehearsal) {
      const set = {
        ...u.settings,
        never_offer: [...new Set([...(u.settings.never_offer ?? []), o.type as string])],
      };
      await t.run(sql`update users set settings = ${json(set)} where id = ${u.id}`);
      await t.run(
        sql`update offers set status = 'withdrawn', decided_at = ${iso(c.now())} where user_id = ${u.id} and type = ${o.type} and status = 'open' and not rehearsal`,
      );
    }
    await write(t, c, u.id, [
      {
        type: 'offer.declined',
        source: { agent: 'web' },
        data: { offer, action_type: o.type, level: o.level, ...(never ? { never: true } : {}) },
      },
    ]);
  });
/** A permission with an end date ends on it. Nothing is asked of anyone, and the next question simply comes again. */
export async function endDue(c: Ctx): Promise<number> {
  const due = await c.db.all(
    sql`select id, user_id, type from grants where status in ('active', 'paused') and expires_at is not null and expires_at <= ${iso(c.now())} limit 500`,
  );
  let n = 0;
  for (const g of due) {
    // two clocks may meet here: the row is held while it is ended, and whoever comes second finds it ended
    const mine = await c.db.as(g.user_id, async (t) => {
      const r = await t.one(
        sql`select id from grants where id = ${g.id} and status in ('active', 'paused') for update`,
      );
      if (r) await endGrants(t, c, g.user_id, [g.id], 'expired');
      return !!r;
    });
    if (mine) {
      n++;
      c.bus.send(g.user_id, { kind: 'revoked', types: [g.type], why: 'expired' });
    }
  }
  return n;
}
/** By grant id, by type, or everything. */
export async function revoke(c: Ctx, u: User, what: string, by: string): Promise<string[]> {
  const gone = await c.db.as(u.id, async (t) => {
    const gs = await t.all(
      sql`select id, type from grants where user_id = ${u.id} and status in ('active', 'paused') and (${what} = 'all' or id = ${what} or type = ${what})`,
    );
    if (gs.length)
      await endGrants(
        t,
        c,
        u.id,
        gs.map((g) => g.id),
        by,
      );
    return gs.map((g) => g.type as string);
  });
  if (gone.length) {
    c.bus.send(u.id, { kind: 'revoked', types: gone });
    c.after(track(c, 'grant_revoked', { user: u.id, props: { n: gone.length, where: by } }));
  }
  return gone;
}
export async function pause(
  c: Ctx,
  u: User,
  on: boolean,
  until: string | null,
  s: { agent: string } = { agent: 'web' },
  eid?: string,
): Promise<void> {
  await c.db.as(u.id, async (t) => {
    if (eid && (await t.one(sql`select id from events where id = ${eid}`))) return;
    const r = (await t.one(sql`select settings from users where id = ${u.id} for update`))!;
    const tripped = r.settings.paused?.why === 'breaker';
    if (tripped && s.agent !== 'web') {
      if (!on)
        throw new Fail(
          403,
          'breaker',
          'Two things went wrong within a week, so Forenod stopped by itself. Start it again on the website.',
        );
      return;
    }
    const set = {
      ...r.settings,
      paused: on ? (tripped ? r.settings.paused : { why: 'you', until }) : null,
      ...(on ? {} : { keep: iso(c.now()) }),
    };
    u.settings = set;
    await t.run(sql`update users set settings = ${json(set)} where id = ${u.id}`);
    await write(t, c, u.id, [
      { id: eid, type: 'mode.changed', source: s, data: { paused: on, ...(until ? { until } : {}) } },
    ]);
  });
  c.bus.send(u.id, { kind: on ? 'paused' : 'resumed', why: 'you' });
}
export const isPaused = (s: Settings, now: number): boolean =>
  !!s.paused && !(s.paused.until && Date.parse(s.paused.until) <= now);

/** Everything the computer needs for the next day, signed. Data only: nothing in it can run. */
export async function bundle(
  c: Ctx,
  u: User,
  device: string,
): Promise<{ bundle: ReturnType<typeof signBundle>; etag: string }> {
  const plan = await planOf(c.db, c, u.id);
  const now = c.now();
  const b = await c.db.as(u.id, async (t): Promise<Bundle> => {
    const kn = await knownOf(t, u.id);
    const gs = await t.all(
      sql`select * from grants where user_id = ${u.id} and status = 'active' and (expires_at is null or expires_at > ${iso(now)}) order by created_at`,
    );
    const gone = await t.all(
      sql`select id from grants where user_id = ${u.id} and status in ('revoked', 'rolled_back') and ended_at > ${iso(now - 3 * 86_400_000)}`,
    );
    const pol = plan.org?.policy;
    const okay = (g: any): boolean => canBeGranted(g.type) && (g.rehearsal || !barred(pol, g.type));
    const real =
      u.settings.pilot || c.env.hold
        ? []
        : gs.filter((g) => !g.rehearsal && okay(g)).slice(0, plan.limits.grants ?? 999);
    const grants: Grant[] = [...real, ...gs.filter((g) => g.rehearsal)].map((g) => ({
      id: g.id,
      type: g.type,
      level: g.level === 'act_quietly' && !plan.limits.quiet ? 'act_and_tell' : g.level,
      agent: g.agent,
      scope: g.scope,
      min_p: g.min_p,
      granted_at: new Date(g.created_at).toISOString(),
      ...(g.rehearsal ? { rehearsal: true } : {}),
      ...(g.expires_at ? { expires_at: new Date(g.expires_at).toISOString() } : {}),
    }));
    const post: Record<string, [number, number]> = { ...kn.post };
    if (gs.some((g) => g.rehearsal)) {
      const r = await knownOf(t, u.id, true);
      for (const g of gs) if (g.rehearsal) post[`rehearsal:${g.type}`] = r.post[g.type]!;
    }
    const st = (await t.one(
      sql`select min(at) as first, count(*) filter (where seal_id is not null and not auto)::int as sealed, count(*) filter (where auto and at > ${iso(now - 86_400_000)})::int as auto from decisions where user_id = ${u.id} and not rehearsal`,
    ))!;
    const off = (await t.one(
      sql`select count(*)::int as n from offers where user_id = ${u.id} and status = 'open'`,
    ))!.n;
    const left =
      plan.limits.seals === null ? null : Math.max(0, plan.limits.seals - (await monthly(t, u.id, now)));
    const paused = isPaused(u.settings, now);
    const S = u.settings;
    const prof = await profileLines(t, u);
    return {
      v: 1,
      user: u.id,
      device,
      issued_at: iso(now),
      expires_at: iso(now + 86_400_000),
      hard_never_version: HARD_NEVER_VERSION,
      mode: paused ? 'paused' : real.length ? 'active' : 'shadow',
      paused_until: paused ? S.paused!.until : null,
      pause_why: paused ? S.paused!.why : null,
      grants,
      revoked: gone.map((g) => g.id),
      posteriors: post,
      counts: ownCounts(kn),
      limits: { tools: plan.limits.tools, grants: plan.limits.grants, seals_left: left },
      guard: S.guard ?? { always: [], predicted: false, budget: 0 },
      opts: {
        corrections: !!S.corrections,
        repo_names: !!S.repo_names,
        full_commands: !!S.full_commands,
        status_line: !!S.status_line,
      },
      owners: S.owners ?? [],
      profile: prof,
      stats: {
        day: st.first ? Math.floor((now - new Date(st.first).getTime()) / 86_400_000) + 1 : 0,
        sealed: st.sealed,
        auto_today: st.auto,
        offers: off,
      },
      ...(S.pilot ? { pilot: true } : {}),
    };
  });
  const { issued_at: _i, expires_at: _e, ...rest } = b;
  const { shaText, canonical } = await import('@forenod/record');
  return {
    bundle: signBundle(b, c.key),
    etag: `"${shaText(canonical({ ...rest, hour: Math.floor(now / 21_600_000) })).slice(0, 24)}"`,
  };
}
/** what the profile says, in one language, for agents to read */
async function profileLines(t: Tx, u: User): Promise<string[]> {
  const { profileOf } = await import('./profile.ts');
  return (await profileOf(t, u)).lines.map((l) => l.en);
}
export async function tidy(c: Ctx, user: string): Promise<void> {
  await c.db.run(
    sql`update decisions set status = 'expired', outcome = 'unknown', resolved_at = ${iso(c.now())} where user_id = ${user} and status = 'open' and at < ${iso(c.now() - 86_400_000)}`,
  );
}
