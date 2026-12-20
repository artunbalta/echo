import { json, sql, type Tx } from '@forenod/db';
import { predict, reasons, worldGuess, worldWhy } from '@forenod/model';
import { newId, outcomeY, seal, short, type SealedPayload } from '@forenod/record';
import {
  DOMAINS,
  actionType,
  describe,
  isNever,
  isWorldType,
  nameOf,
  redactText,
  worldType,
  type Described,
} from '@forenod/taxonomy';
import { z } from 'zod';
import { Fail, iso, type Ctx } from './env.ts';
import { write, type Entry } from './record.ts';
import { knownOf, type Known } from './person.ts';
import { profileOf, profileText } from './profile.ts';
import { chose, settledSince, type Settled } from './decide.ts';
import type { User } from './account.ts';

// What an agent asks over MCP. Everything here is advice: no answer from this file can allow anything.
export interface Client {
  id: string;
  name: string;
}
export const Action = z.object({
  action: z
    .string()
    .min(1)
    .max(500)
    .describe("Plain description, e.g. 'install the package left-pad in the current repo'"),
  domain: z.enum(DOMAINS),
  reversibility: z.enum(['trivial', 'easy', 'hard', 'irreversible']).optional(),
  affects_others: z.boolean().optional(),
  amount: z.object({ value: z.number().optional(), currency: z.string().max(8).optional() }).optional(),
});
export type Action = z.infer<typeof Action>;
export interface Checked {
  p_approve: number;
  recommendation: 'ask' | 'act_and_tell' | 'act';
  reason: string;
  /** for the agent: what to do with this answer */ next: string;
  seal_id: string;
  sealed: string;
}
const NEXT: Record<Checked['recommendation'], string> = {
  ask: 'Ask them before you do this. When they have answered, call forenod_report_outcome with this seal_id.',
  act_and_tell:
    'They let their coding agent do this kind of thing and hear about it afterwards. If your own rules allow it, go on, then say what you did.',
  act: 'They let their coding agent do this kind of thing. If your own rules allow it, go on.',
};
type Lang = 'en' | 'tr';

/** Yes and no from earlier checks of the same kind. An agent reports these, so they count for guesses here and never towards a grant. */
async function countOf(t: Tx, user: string, type: string): Promise<{ s: number; n: number }> {
  const r = (await t.one(
    sql`select count(*)::int as n, coalesce(sum(y), 0)::int as s from (select y from mcp_checks where user_id = ${user} and type = ${type} and y is not null order by at desc limit 40) x`,
  ))!;
  return { s: r.s, n: r.n };
}
interface Guess {
  d: Described;
  p: number;
  /** the more careful of the guess and what their answers outside the game bear by themselves: where to stop and how bold the advice may be go by it */
  safe: number;
  baseline: number;
  reason: string;
  /** sealed with the guess: this person's own answers of the kind, and how often people in general say yes */ why: string;
  recommendation: Checked['recommendation'];
}
async function guessFor(t: Tx, c: Ctx, u: User, kn: Known, a: Action, l: Lang): Promise<Guess> {
  const d = describe(a.action, a.domain, a);
  const n = await countOf(t, u.id, d.type);
  const i = l === 'tr' ? 1 : 0;
  if (isWorldType(d.type)) {
    const g = worldGuess(d, kn.person, n);
    return {
      d,
      p: g.p,
      safe: Math.min(g.p, worldGuess(d, undefined, n).p),
      baseline: g.baseline,
      reason: worldWhy(d, g, n, kn.person, l),
      why: `own ${n.s}/${n.n}; people ${g.baseline}`,
      recommendation: 'ask',
    };
  }
  const x = { novelty: 'seen', reversibility: d.rev } as const;
  const pr = predict([d.type], x, kn.post, kn.person, kn.k);
  const told = (q: number): number => Math.round(((8 * q + n.s * 0.5) / (8 + n.n * 0.5)) * 1e4) / 1e4;
  const p = told(pr.p);
  const safe = Math.min(p, told(predict([d.type], x, kn.plain).p));
  const own = kn.counts.get(d.type);
  const never = isNever(d.type);
  // advice can only be as bold as a permission the person has already given for this kind of work, and never beyond it
  const g =
    never || u.settings.paused || a.domain !== 'coding'
      ? null
      : await t.one(
          sql`select level, min_p from grants where user_id = ${u.id} and type = ${d.type} and status = 'active' and not rehearsal order by level limit 1`,
        );
  const bold = g && safe >= g.min_p && d.sure;
  const reason = !d.sure
    ? [
        'Forenod could not tell what this does, so its guess is a weak one.',
        'Forenod bunun ne yaptığını anlayamadı; tahmini de zayıf.',
      ][i]!
    : own && own.n >= 3
      ? [
          `You said yes to ${own.s} of ${own.n} like this.`,
          `Buna benzer ${own.n} işin ${own.s} tanesine evet dedin.`,
        ][i]!
      : never
        ? ['This is on the list that always asks.', 'Bu, her zaman sorulacaklar listesinde.'][i]!
        : [
            'Not enough of your own answers yet, so this leans on people in general.',
            'Kendi cevapların henüz az; şimdilik genele bakıyor.',
          ][i]!;
  return {
    d,
    p,
    safe,
    baseline: pr.baseline,
    reason,
    why: reasons([d.type], x, kn.post, own ? { [d.type]: [own.s, own.n] } : {}),
    recommendation: bold ? (g!.level === 'act_quietly' ? 'act' : 'act_and_tell') : 'ask',
  };
}
const keepNote = (u: User, a: Action): string | null =>
  u.settings.full_commands ? JSON.stringify({ text: redactText(a.action).slice(0, 300) }) : null;
async function store(
  t: Tx,
  c: Ctx,
  u: User,
  cl: Client,
  a: Action,
  g: Guess,
  plan?: { id: string; step: number },
): Promise<Checked & { check: string; commitment: string }> {
  const id = newId('chk');
  const now = iso(c.now());
  const src = { agent: 'mcp', client: cl.name };
  const features = {
    domain: g.d.domain,
    reversibility: g.d.rev,
    blast_radius: g.d.blast,
    ...(g.d.others ? { affects_others: true } : {}),
    ...(g.d.amount ? { amount: g.d.amount } : {}),
  };
  const payload: SealedPayload = {
    seal_id: newId('seal'),
    request: id,
    model: 'v0.1',
    p: g.p,
    guess: g.p >= 0.5 ? 'approve' : 'reject',
    recommendation: g.recommendation,
    baseline_rule_p: g.baseline,
    why: g.why,
    created_at: now,
  };
  const s = seal(payload);
  await t.run(
    sql`insert into seals (id, user_id, kind, ref, commitment, salt, payload, created_at) values (${payload.seal_id}, ${u.id}, 'mcp', ${id}, ${s.commitment}, ${s.salt}, ${json(payload)}, ${now})`,
  );
  await t.run(
    sql`insert into mcp_checks (id, user_id, client_id, client_name, domain, type, features, p, baseline, recommendation, plan_id, step, note, at) values (${id}, ${u.id}, ${cl.id}, ${cl.name}, ${g.d.domain}, ${g.d.type}, ${json(features)}, ${g.p}, ${g.baseline}, ${g.recommendation}, ${plan?.id ?? null}, ${plan?.step ?? null}, ${keepNote(u, a)}, ${now})`,
  );
  await write(t, c, u.id, [
    {
      type: 'mcp.check',
      source: src,
      data: {
        check: id,
        action_type: g.d.type,
        ...features,
        ...(plan ? { plan: plan.id, step: plan.step } : {}),
      },
    },
    {
      type: 'prediction.sealed',
      source: src,
      data: { seal_id: payload.seal_id, request: id, commitment: s.commitment, sealed_by: 'server' },
    },
  ]);
  return {
    check: id,
    commitment: s.commitment,
    p_approve: Math.round(g.p * 100) / 100,
    recommendation: g.recommendation,
    reason: g.reason,
    next: NEXT[g.recommendation],
    seal_id: payload.seal_id,
    sealed: short(s.commitment),
  };
}
/** A person who hides the numbers, or is in a study, must not read the guess before answering. The agent is then told only to ask. */
const blind = (u: User): boolean => !!(u.settings.pilot || u.settings.hide_p);
const shut = (u: User, r: Checked): Checked =>
  blind(u)
    ? ({
        recommendation: 'ask',
        reason: 'The guess stays sealed until the person answers.',
        next: NEXT.ask,
        seal_id: r.seal_id,
        sealed: r.sealed,
      } as Checked)
    : {
        p_approve: r.p_approve,
        recommendation: r.recommendation,
        reason: r.reason,
        next: r.next,
        seal_id: r.seal_id,
        sealed: r.sealed,
      };

export async function check(c: Ctx, u: User, cl: Client, a: Action, l: Lang = 'en'): Promise<Checked> {
  await room(c, u);
  const r = await c.db.as(u.id, async (t) => {
    const g = await guessFor(t, c, u, await knownOf(t, u.id), a, l);
    return { g, r: await store(t, c, u, cl, a, g) };
  });
  c.bus.send(u.id, {
    kind: 'check',
    id: r.r.check,
    type: r.g.d.type,
    client: cl.name,
    commitment: r.r.commitment,
    short: r.r.sealed,
  });
  return shut(u, r.r);
}
/** A flood of checks from one agent is turned away before it fills somebody's record. */
async function room(c: Ctx, u: User, n = 1): Promise<void> {
  const r = await c.db.one(
    sql`select count(*)::int as n from mcp_checks where user_id = ${u.id} and at > ${iso(c.now() - 3_600_000)}`,
  );
  if ((r?.n ?? 0) + n > 400)
    throw new Fail(429, 'slow_down', 'Too many checks in the last hour.', { retry_after: 600 });
}

export interface PlanStep {
  step: number;
  action: string;
  /** stop before this one and ask */ stop: boolean;
  p_approve?: number;
  reason: string;
  seal_id: string;
  sealed: string;
}
export interface Planned {
  summary: string;
  stop_before: number[];
  next: string;
  steps: PlanStep[];
}
/**
 * A whole pipeline at once. It says where this person would want to be stopped and asked, so that an agent asks once, at the right place,
 * and not at every step. Every step gets its own sealed guess. In a sealed study the stops are where people in general want to be asked,
 * because stops chosen from the guesses would give the guesses away.
 */
export async function plan(c: Ctx, u: User, cl: Client, steps: Action[], l: Lang = 'en'): Promise<Planned> {
  await room(c, u, steps.length);
  const id = newId('pln');
  const out = await c.db.as(u.id, async (t) => {
    const kn = await knownOf(t, u.id);
    const r: { g: Guess; r: Awaited<ReturnType<typeof store>> }[] = [];
    for (const [i, a] of steps.entries()) {
      const g = await guessFor(t, c, u, kn, a, l);
      r.push({ g, r: await store(t, c, u, cl, a, g, { id, step: i + 1 }) });
    }
    return r;
  });
  const b = blind(u);
  const likely = (g: Guess): number => (b ? g.baseline : g.safe);
  const own = steps.map((a, i) => ownWord(a, out[i]!.g, likely(out[i]!.g)));
  const stops = out.map((x, i) => stopAt(steps[i]!, x.g, likely(x.g)));
  const at = stops.flatMap((v, i) => (v ? [i + 1] : []));
  const all = at.length === steps.length;
  c.bus.send(u.id, {
    kind: 'plan',
    id,
    client: cl.name,
    steps: out.map((x) => ({ type: x.g.d.type, short: x.r.sealed })),
  });
  const tr = l === 'tr';
  const s = [
    !at.length
      ? tr
        ? 'Bu planda durup sorman gereken bir yer yok.'
        : 'Nothing in this plan needs a stop of its own.'
      : tr
        ? `${all ? 'Her adımdan önce' : `${list(at, 'tr')}. adımdan önce`} dur ve sor.`
        : `Stop and ask before ${all ? 'every step' : `step${at.length > 1 ? 's' : ''} ${list(at, 'en')}`}.`,
    all
      ? ''
      : tr
        ? `${at.length ? 'Kalanı için baştaki' : 'Baştaki'} tek bir evet yeter; işi senden istedilerse o evet zaten var.`
        : `${at.length ? 'For the rest one' : 'One'} yes at the start is enough; if they gave you this job, you have it.`,
    b
      ? tr
        ? 'Bu kişi hakkındaki tahminler, o cevap verene kadar mühürlü; duraklar çoğu insana göre seçildi.'
        : 'The guesses about this person stay sealed until they answer; the stops are where most people want to be asked.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  // read as something that reaches people, and the agent says it stays here: one of the two is wrong, and only the agent can tell which
  const odd = at.filter((n) => steps[n - 1]!.affects_others === false && reachesOut(out[n - 1]!.g.d));
  const next = at.length
    ? [
        'Tell them where you will stop. Do the other steps if your own rules allow them. At each stop ask and wait; one question can cover several stops. Steps that do not depend on the answer need not wait for it. Then call forenod_report_outcome with the seal_ids they answered for.',
        odd.length
          ? `Step${odd.length > 1 ? 's' : ''} ${list(odd, 'en')} ${odd.length > 1 ? 'were' : 'was'} read as something others would see, and you say it affects nobody else. If it was read wrongly, put it once more in plainer words, with all it does, and go by that answer.`
          : '',
      ]
        .filter(Boolean)
        .join(' ')
    : 'Go on if your own rules allow it. If you do ask them about a step, call forenod_report_outcome with its seal_id.';
  return {
    summary: s,
    stop_before: at,
    next,
    steps: out.map((x, i) => ({
      step: i + 1,
      action: nameOf(x.g.d.type, l),
      stop: stops[i]!,
      ...(b
        ? {
            reason: tr
              ? 'Tahmin, kişi cevap verene kadar mühürlü.'
              : 'The guess stays sealed until the person answers.',
          }
        : {
            p_approve: x.r.p_approve,
            reason: stops[i]
              ? stopWhy(x.g, l)
              : own[i]
                ? tr
                  ? 'Forenod bunun ne yaptığını anlayamadı; kolay geri alındığını ve başkasına dokunmadığını sen söylüyorsun.'
                  : 'Forenod could not tell what this does, and goes by your word that it is easy to undo and touches nobody else.'
                : x.g.reason,
          }),
      seal_id: x.r.seal_id,
      sealed: x.r.sealed,
    })),
  };
}
const reachesOut = (d: Described): boolean =>
  d.sure && (worldType(d.type)?.blast === 'other_people' || d.type === 'people.send');
/**
 * A step is worth its own question when the person may well say no, when it spends, reaches somebody else or is hard to undo, or when it is
 * on the list that always asks. A file written or a draft made on their own computer is none of these: they gave the job, and it can still
 * be changed.
 */
const stopHere = (g: Pick<Guess, 'd'>, p: number): boolean =>
  p < 0.7 ||
  !g.d.sure ||
  g.d.others ||
  g.d.rev === 'irreversible' ||
  (isWorldType(g.d.type) ? g.d.rev === 'hard' : isNever(g.d.type) && actionType(g.d.type).risk >= 60);
/**
 * A sentence with nothing in it that Forenod knows, good or bad. What the agent says of the step is then all there is to go by: in their
 * own files, easy to undo, nobody else touched. That is no place to stop them, unless they are known to say no to such things.
 */
const ownWord = (a: Action, g: Pick<Guess, 'd'>, p: number): boolean =>
  !g.d.sure &&
  (a.domain === 'coding' || a.domain === 'files') &&
  (a.reversibility === 'trivial' || a.reversibility === 'easy') &&
  a.affects_others === false &&
  !a.amount &&
  p >= 0.5;
/** What the agent itself calls hard to undo is a stop, however harmless its words sound. */
const stopAt = (a: Action, g: Pick<Guess, 'd'>, p: number): boolean =>
  !ownWord(a, g, p) && (a.reversibility === 'hard' || stopHere(g, p));
/** Why it stops there. The reason of a guess says how likely a yes is, and a likely yes is no reason to stop. */
const stopWhy = (g: Guess, l: Lang): string => {
  const say = (en: string, tr: string): string => (l === 'tr' ? tr : en);
  if (g.p < 0.5) return g.reason;
  if (!g.d.sure)
    return say(
      'Forenod could not tell what this does, so its guess is a weak one.',
      'Forenod bunun ne yaptığını anlayamadı; tahmini de zayıf.',
    );
  if (!isWorldType(g.d.type) && isNever(g.d.type))
    return say('This is on the list that always asks.', 'Bu, her zaman sorulacaklar listesinde.');
  if (g.d.type === 'purchase.buy') return say('It spends money.', 'Para harcıyor.');
  if (g.d.others)
    return say('Other people would see it, and it can’t be taken back.', 'Başkaları görür ve geri alınamaz.');
  if (g.d.rev === 'irreversible') return say('It can’t be taken back.', 'Geri alınamaz.');
  if (g.d.rev === 'hard') return say('It is hard to undo.', 'Geri alması zor.');
  return say('Many people would want to see this first.', 'Birçok kişi bunu önce görmek ister.');
};
/** The same question about somebody Forenod knows nothing of. For the examples on the site: nothing is kept. */
export function forStranger(a: Action): { p: number; stop: boolean } {
  const d = describe(a.action, a.domain, a);
  const p = isWorldType(d.type)
    ? worldGuess(d, undefined, { s: 0, n: 0 }).p
    : predict([d.type], { novelty: 'seen', reversibility: d.rev }, {}).p;
  return { p, stop: stopAt(a, { d }, p) };
}
const list = (n: number[], l: Lang): string =>
  n.length < 2 ? String(n[0] ?? '') : `${n.slice(0, -1).join(', ')} ${l === 'tr' ? 've' : 'and'} ${n.at(-1)}`;

export const Reported = z.enum(['approved', 'rejected', 'modified', 'undone']);
export interface Opened {
  seal_id: string;
  guess: string;
  /** how sure it was of a yes, or of the way on it had written down */ p_approve?: number;
  p?: number;
  right: boolean | null;
}
/** One answer may have covered several steps, so it can come back for several seals at once. */
export async function outcomes(
  c: Ctx,
  u: User,
  cl: Client,
  o: { seal_id?: string; seal_ids?: string[]; outcome?: z.infer<typeof Reported>; chose?: string },
): Promise<{ ok: true; guesses: Opened[] }> {
  const ids = [...new Set([...(o.seal_id ? [o.seal_id] : []), ...(o.seal_ids ?? [])])];
  if (!ids.length) throw new Fail(400, 'invalid_request', 'It needs the seal_id of a check.');
  if (!o.outcome && !o.chose)
    throw new Fail(400, 'invalid_request', 'Say what they decided, or which way on they chose.');
  const guesses: Opened[] = [];
  for (const id of ids) {
    const fork = o.chose ? await chose(c, u, cl, id, o.chose) : null;
    if (fork) {
      if (!u.settings.pilot) guesses.push({ seal_id: id, ...fork });
      continue;
    }
    if (!o.outcome) throw new Fail(404, 'unknown_seal', 'No fork with that seal.');
    const { ok: _ok, ...g } = await outcome(c, u, cl, id, o.outcome);
    /* in a sealed study the guess stays shut until it ends, so the app is told nothing it could pass on */ if (
      !u.settings.pilot
    )
      guesses.push({ seal_id: id, ...g });
  }
  return { ok: true, guesses };
}
export async function outcome(
  c: Ctx,
  u: User,
  cl: Client,
  seal_id: string,
  o: z.infer<typeof Reported>,
): Promise<{ ok: true; guess: string; p_approve: number; right: boolean | null }> {
  const r = await c.db.as(u.id, async (t) => {
    const s = await t.one(sql`select * from seals where id = ${seal_id} and kind = 'mcp'`);
    const k = s ? await t.one(sql`select * from mcp_checks where id = ${s.ref} for update`) : null;
    if (!s || !k) throw new Fail(404, 'unknown_seal', 'No check with that seal.');
    const p = s.payload as SealedPayload;
    const y = outcomeY(o);
    if (!k.resolved_at) {
      const now = iso(c.now());
      const src = { agent: 'mcp', client: cl.name };
      await t.run(
        sql`update mcp_checks set outcome = ${o}, y = ${y}, resolved_at = ${now} where id = ${k.id}`,
      );
      await t.run(sql`update seals set opened_at = ${now} where id = ${s.id}`);
      const ev: Entry[] = [
        {
          type: 'mcp.outcome',
          source: src,
          data: { check: k.id, seal_id: s.id, action_type: k.type, outcome: o },
        },
        { type: 'prediction.revealed', source: src, data: { seal_id: s.id, salt: s.salt, payload: p } },
      ];
      await write(t, c, u.id, ev);
    }
    // the first answer stands; a later "undone" after a yes is the one change that is let in
    else if (o === 'undone' && k.outcome === 'approved') {
      await t.run(sql`update mcp_checks set outcome = 'undone', y = 0 where id = ${k.id}`);
      await write(t, c, u.id, [
        {
          type: 'mcp.outcome',
          source: { agent: 'mcp', client: cl.name },
          data: { check: k.id, action_type: k.type, outcome: 'undone' },
        },
      ]);
    }
    const first = k.outcome && !(o === 'undone' && k.outcome === 'approved') ? k.y : y;
    return {
      id: k.id as string,
      type: k.type as string,
      guess: p.guess,
      p: p.p,
      hit: first === null ? null : (p.p >= 0.5 ? 1 : 0) === first,
    };
  });
  c.bus.send(u.id, {
    kind: 'checked',
    id: r.id,
    type: r.type,
    outcome: o,
    ...(u.settings.pilot
      ? { guess: null, hit: null, p: null }
      : { guess: r.guess, hit: r.hit, p: u.settings.hide_p ? null : r.p }),
    client: cl.name,
  });
  return { ok: true, guess: r.guess, p_approve: Math.round(r.p * 100) / 100, right: r.hit };
}
/** A question that can wait goes into the person's next ferry, so nobody is interrupted for it. */
export async function askLater(
  c: Ctx,
  u: User,
  cl: Client,
  text: string,
  options: string[],
): Promise<{ queued: true; waiting: number }> {
  const tidy = (s: string, n: number) =>
    redactText(s)
      .replace(/[\u0000-\u001f\u007f<>]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, n);
  const q = tidy(text, 240);
  const os = [...new Set(options.map((o) => tidy(o, 60)))].filter(Boolean);
  if (!q || os.length < 2)
    throw new Fail(400, 'bad_question', 'It needs a question and at least two different answers.');
  return c.db.as(u.id, async (t) => {
    const n = (await t.one(
      sql`select count(*)::int as n from questions where user_id = ${u.id} and kind = 'agent' and status in ('open', 'shown')`,
    ))!.n as number;
    if (n >= 5)
      throw new Fail(429, 'queue_full', 'Five questions are already waiting. Let them be answered first.');
    const id = newId('qst');
    await t.run(
      sql`insert into questions (id, user_id, kind, data, client, created_at) values (${id}, ${u.id}, 'agent', ${json({ text: q, options: os })}, ${cl.name}, ${iso(c.now())})`,
    );
    await write(t, c, u.id, [
      {
        type: 'mcp.question',
        source: { agent: 'mcp', client: cl.name },
        data: { question: id, options: os.length },
      },
    ]);
    return { queued: true as const, waiting: n + 1 };
  });
}
/** Answers to this client's own questions, so that asking later leads somewhere. */
export const answersFor = (c: Ctx, u: User, cl: Client): Promise<{ question: string; answer: string }[]> =>
  c.db.as(u.id, async (t) =>
    (
      await t.all(
        sql`select data, answer from questions where user_id = ${u.id} and kind = 'agent' and status = 'answered' and client = ${cl.name} order by answered_at desc limit 5`,
      )
    ).map((q) => ({
      question: q.data.text as string,
      answer: (q.data.options[Number(q.answer)] as string) ?? '',
    })),
  );
/** Leave a question, collect answers, or both. */
export async function later(
  c: Ctx,
  u: User,
  cl: Client,
  o: { question?: string; options?: string[] },
): Promise<{
  queued: boolean;
  waiting: number;
  answered: { question: string; answer: string }[];
  settled: Settled[];
}> {
  if (o.question && !o.options)
    throw new Fail(400, 'bad_question', 'It needs two to four answers to choose from.');
  const q = o.question
    ? await askLater(c, u, cl, o.question, o.options!)
    : {
        queued: false,
        waiting: await c.db.as(
          u.id,
          async (t) =>
            (await t.one(
              sql`select count(*)::int as n from questions where user_id = ${u.id} and kind = 'agent' and status in ('open', 'shown')`,
            ))!.n as number,
        ),
      };
  return { ...q, answered: await answersFor(c, u, cl), settled: await settledSince(c, u, cl) };
}
export async function profileFor(
  c: Ctx,
  u: User,
  cl: Client,
  domain: string | undefined,
  l: Lang = 'en',
): Promise<string> {
  return c.db.as(u.id, async (t) => {
    const lines = (await profileOf(t, u)).lines.filter(
      (x) => !domain || domain === 'coding' || !x.evidence.types?.length,
    );
    await write(t, c, u.id, [
      {
        type: 'mcp.check',
        source: { agent: 'mcp', client: cl.name },
        data: { read: 'profile', ...(domain ? { domain } : {}) },
      },
    ]);
    const body = profileText(lines, l);
    return body
      ? `${l === 'tr' ? `Bu kişinin kendi kararlarından yazıldı, ${c.env.app}/app/settings sayfasında değiştirebilir. Bilgi içindir, izin değildir.` : `Written from this person’s own decisions; they can change it at ${c.env.app}/app/settings. Background, not permission.`}\n${body}`
      : l === 'tr'
        ? 'Henüz yazacak kadar karar yok. Sormaya devam et.'
        : 'Not enough decisions yet to say anything. Keep asking.';
  });
}
