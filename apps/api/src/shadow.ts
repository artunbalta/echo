import { z } from 'zod';
import { json, sql, type Tx } from '@forenod/db';
import { PARAMS, shadow, type Param } from '@forenod/model';
import { chancesFrom, type Estimate, type Item } from '@forenod/game';
import { opens, seal, type SealedPayload } from '@forenod/record';
import { Fail, iso, type Ctx } from './env.ts';
import type { User } from './account.ts';
import { knownOf, type ForkData } from './person.ts';
import { write } from './record.ts';

/**
 * One question, asked in the dark: does how somebody plays in the village say anything about how they decide at work? Nobody knows, so it is measured
 * before it is used (docs/MODEL.md, “The question in the dark”).
 *
 * Whoever says yes to it lends a signature of how their echo plays: sixty-four numbers, made in their own browser out of the point it keeps. Every
 * night it is worked out what those numbers say about how the others decide, and from then on a second guess is sealed beside each one their agents
 * ask for. Nobody is shown it, the person included, and nothing is done with it: this file alone knows of the two tables, it answers no route but the
 * one the numbers come in by and the one their own file goes out by, which has the numbers and not the guesses, and only the report (infra/shadow.ts)
 * opens what it sealed. A test goes red when anything else reads them.
 */
/** Ten minutes of somebody: with less than that a point says little of them. */
export const TICKS = 6000;
/** The work grows with the cube of how many there are, so no more than these are learnt from: the ones whose numbers are newest. */
const MOST = 200;
/** No chance is taken for less than this: one answer nobody saw coming does not outweigh a month of them. */
const LEAST = 1e-3;

export const SignIn = z.object({
  net: z.string().regex(/^[\w.-]{1,40}$/),
  sig: z.array(z.number().min(-8).max(8)).length(64),
  ticks: z.number().int().min(TICKS).max(1e9),
});
/** Where a guess about somebody would start, learnt from the others on a given night. */
interface Begun {
  net: string;
  people: number;
  rho: number;
  all: shadow.Start;
  play: shadow.Start;
}
/** What is sealed beside the real guess: the same question, from a start that everybody shares, and from that together with what play says. */
interface Hidden {
  kind: 'shadow-1';
  question: string;
  net: string;
  people: number;
  rho: number;
  all: Record<string, number>;
  play: Record<string, number>;
}
export interface Dark {
  payload: Hidden;
  salt: string;
  commitment: string;
}
const r4 = (x: number): number => Math.round(x * 1e4) / 1e4;
const on = (u: Pick<User, 'settings'>): boolean => !!u.settings.shadow;

/** For the village's page: whether they said yes, and what it sent last. */
export async function door(
  c: Ctx,
  u: User | null,
): Promise<{ on: boolean; net: string | null; at: string | null }> {
  if (!u || u.anonymous || !on(u)) return { on: false, net: null, at: null };
  const r = await c.db.as(u.id, (t) => t.one(sql`select net, at from shadows where user_id = ${u.id}`));
  return { on: true, net: r?.net ?? null, at: r ? iso(new Date(r.at).getTime()) : null };
}
/** The sixty-four numbers come in. Whether there is a yes is asked in the same breath as they are written: one that comes after the no finds nothing. */
export async function put(c: Ctx, u: User, b: z.infer<typeof SignIn>): Promise<{ ok: true }> {
  const n = await c.db.as(u.id, (t) =>
    t.run(
      sql`insert into shadows (user_id, net, sig, ticks, at) select id, ${b.net}, ${json(b.sig)}, ${b.ticks}, ${iso(c.now())} from users where id = ${u.id} and not anonymous and settings->>'shadow' = 'true' on conflict (user_id) do update set net = excluded.net, sig = excluded.sig, ticks = excluded.ticks, at = excluded.at`,
    ),
  );
  if (!n) throw new Fail(409, 'off', 'They have not said yes to this.');
  return { ok: true };
}
/** A yes of its own, and off takes everything with it: the numbers, and every guess that was sealed because of them. */
export async function switched(c: Ctx, u: User, yes: boolean): Promise<void> {
  await c.db.as(u.id, async (t) => {
    await write(t, c, u.id, [
      {
        type: yes ? 'consent.granted' : 'consent.revoked',
        source: { agent: 'web' },
        data: { what: 'shadow' },
      },
    ]);
    if (!yes) await gone(t, u.id);
  });
}
const gone = async (t: Tx, user: string): Promise<void> => {
  // the numbers first: a guess that is being put away at this moment holds on to them, so it is there to be deleted once they are gone
  await t.run(sql`delete from shadows where user_id = ${user}`);
  await t.run(sql`delete from shadow_guesses where user_id = ${user}`);
};
/** They erased what their echo has learnt: what was made of it goes too. The yes stands, for whatever it learns from now on. */
export const forget = (c: Ctx, u: User): Promise<void> => c.db.as(u.id, (t) => gone(t, u.id));

const ABOUT = {
  en: '64 numbers about how your echo plays in the village, made in your own browser because you said yes to one question: does play say anything about work? They are kept to find that out, and nothing is done with them: no answer, no bar and no permission looks at them. Nobody is shown the guesses that are sealed because of them, not even you, so those are not in this file.',
  tr: 'Yankının köyde nasıl oynadığını anlatan 64 sayı. Tek bir soruya evet dediğin için kendi tarayıcında çıkarıldı: oyun, iş hakkında bir şey söylüyor mu? Yalnız bunu anlamak için saklanır, onlarla hiçbir şey yapılmaz: hiçbir cevap, hiçbir eşik, hiçbir izin onlara bakmaz. Onlar yüzünden mühürlenen tahminleri kimse görmez, sen de görmezsin; o yüzden bu dosyada yoklar.',
};
const NOT_HERE = {
  en: ' The numbers themselves are in the file you take from your own page. This one was taken with the key of a computer, which your agents have too.',
  tr: ' Sayıların kendisi, kendi sayfandan aldığın dosyada. Bu dosya bir bilgisayarın anahtarıyla alındı; o anahtar ajanlarında da var.',
};
/** The numbers, for the file somebody takes with them, and what they are. `own`: they took it from their own page. A computer's key opens nothing of this. */
export async function* fileOf(c: Ctx, u: User, own: boolean): AsyncGenerator<string> {
  const r = await c.db.as(u.id, (t) =>
    t.one(sql`select net, ticks, at, sig from shadows where user_id = ${u.id}`),
  );
  if (!r) return;
  const { sig, ...rest } = r;
  const lang = u.lang === 'tr' ? 'tr' : 'en';
  const about = ABOUT[lang] + (own ? '' : NOT_HERE[lang]);
  yield JSON.stringify({ kind: 'beside', what: 'shadow', about, ...rest, ...(own ? { sig } : {}) }) + '\n';
}

/** The second guess, made just before the real one is sealed. Null for nearly everybody, and wherever anything goes wrong: nothing waits for it or leans on it. */
export async function guess(t: Tx, u: User, est: Estimate, item: Item): Promise<Dark | null> {
  if (!on(u)) return null;
  const begun = (await t.one(sql`select start from shadows where user_id = ${u.id} and start is not null`))
    ?.start as Begun | undefined;
  if (!begun) return null;
  try {
    const listed = (p: number[]): Record<string, number> =>
      Object.fromEntries(item.options.map((o, i) => [o.id, r4(p[i]!)]));
    const [all, play] = chancesFrom(est.point, item, [begun.all, begun.play]).map(listed);
    const payload: Hidden = {
      kind: 'shadow-1',
      question: item.id,
      net: begun.net,
      people: begun.people,
      rho: begun.rho,
      all: all!,
      play: play!,
    };
    return { payload, ...seal(payload) };
  } catch (e) {
    console.error('[forenod] in the dark:', e instanceof Error ? e.message : e);
    return null;
  }
}
/** Kept apart from the real one, which holds nothing of it but its seal. One that was on its way when they said no finds no numbers of theirs any more, and is not kept. */
export const keep = (t: Tx, user: string, question: string, d: Dark, at: string): Promise<number> =>
  t.run(
    sql`insert into shadow_guesses (question, user_id, payload, salt, commitment, at) select ${question}::text, user_id, ${json(d.payload)}::jsonb, ${d.salt}::text, ${d.commitment}::text, ${at}::timestamptz from shadows where user_id = ${user} for share`,
  );

/** Every night: what play says about work, as far as the people who said yes can tell, and where a guess about each of them would start, out of the others alone. */
export async function refit(c: Ctx): Promise<{ people: number; rho: number } | null> {
  const rows = await c.db.all(
    sql`select s.user_id, s.net, s.sig from shadows s join users u on u.id = s.user_id where u.settings->>'shadow' = 'true' order by s.at desc, s.user_id limit ${MOST}`,
  );
  // numbers made with different networks cannot be laid side by side: the one most of them have
  const many = new Map<string, number>();
  for (const r of rows) many.set(r.net, (many.get(r.net) ?? 0) + 1);
  const net = [...many].sort((a, b) => b[1] - a[1])[0]?.[0];
  const people = rows.filter((r) => r.net === net);
  const out = (users: string[]) =>
    c.db.run(sql`update shadows set start = null where start is not null and not (user_id = any(${users}))`);
  if (people.length < shadow.ENOUGH.people) {
    await out([]);
    return null;
  }
  const seen: shadow.Sight[] = [];
  for (const r of people) {
    const { est } = await c.db.as(r.user_id, (t) => knownOf(t, r.user_id));
    seen.push({
      sig: r.sig,
      work: Object.fromEntries(PARAMS.map((p: Param) => [p, est.traits[p]])),
    });
  }
  // a scale at a time, and whoever asks for something meanwhile is served in between
  const K = shadow.alikeness(seen.map((x) => x.sig));
  const scales: shadow.Scale[] = [];
  for (const p of PARAMS) {
    scales.push(shadow.scaleOf(seen, K, p));
    await new Promise((ok) => setImmediate(ok));
  }
  const got = shadow.together(seen.length, scales);
  const short = (s: shadow.Start): shadow.Start =>
    Object.fromEntries(Object.entries(s).map(([k, x]) => [k, r4(x)]));
  for (const [i, r] of people.entries()) {
    const begun: Begun = {
      net: net!,
      people: got.people,
      rho: r4(got.rho),
      all: short(got.all[i]!),
      play: short(got.play[i]!),
    };
    await c.db.run(
      sql`update shadows set start = ${json({ ...begun, between: got.between })}, fit_at = ${iso(c.now())} where user_id = ${r.user_id}`,
    );
  }
  await out(people.map((r) => r.user_id));
  return { people: got.people, rho: r4(got.rho) };
}

export interface Told {
  /** who said yes, and whose browser has sent its numbers since */ yes: number;
  signed: number;
  /** what the last night came to; null while there are too few people */ learnt: {
    people: number;
    rho: number;
    between: [number, number];
    net: string;
    at: string;
  } | null;
  /** guesses sealed in the dark, and how many of those questions they have answered since */ sealed: number;
  answered: number;
  /** answered after something had been chosen for them, which an answer leans to: not counted */ led: number;
  /** whose seal does not open: not counted either */ broken: number;
  counted: number;
  /** of the counted ones, how many each would have had right */ right: {
    now: number;
    all: number;
    play: number;
  };
  /** who has enough of them to be counted, and how much less surprised the guess out of play was than what is done today, and than what they all share */ people: number;
  over: { now: shadow.Gain | null; all: shadow.Gain | null };
  shown: boolean;
}
/** What came of it so far. Numbers about everybody together: nobody is in it by name, and nobody's decisions are. */
export async function report(c: Ctx): Promise<Told> {
  const who = await c.db.all(
    sql`select u.id, s.net, s.start, s.fit_at from users u left join shadows s on s.user_id = u.id where u.settings->>'shadow' = 'true'`,
  );
  const last = who
    .filter((r) => r.start)
    .sort((a, b) => new Date(b.fit_at).getTime() - new Date(a.fit_at).getTime())[0];
  const rows = await c.db.all(
    sql`select g.user_id, g.payload, g.salt, g.commitment, q.status, q.answer, q.data, s.payload as said, s.salt as main_salt, s.commitment as main from shadow_guesses g join users u on u.id = g.user_id join questions q on q.id = g.question left join seals s on s.id = q.data->>'seal' where u.settings->>'shadow' = 'true' order by g.at`,
  );
  const told: Told = {
    yes: who.length,
    signed: who.filter((r) => r.net).length,
    learnt: last
      ? {
          people: last.start.people,
          rho: last.start.rho,
          between: last.start.between,
          net: last.start.net,
          at: iso(new Date(last.fit_at).getTime()),
        }
      : null,
    sealed: rows.length,
    answered: 0,
    led: 0,
    broken: 0,
    counted: 0,
    right: { now: 0, all: 0, play: 0 },
    people: 0,
    over: { now: null, all: null },
    shown: false,
  };
  const each = new Map<string, { now: number[]; all: number[] }>();
  const first = (p: Record<string, number>): string =>
    Object.entries(p).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  for (const r of rows) {
    if (r.status !== 'answered') continue;
    told.answered++;
    const d = r.data as ForkData;
    if (d.taken || d.alone) {
      told.led++;
      continue;
    }
    const said = r.said as SealedPayload | null;
    const hidden = r.payload as Hidden;
    if (
      !said?.options ||
      said.shadow !== r.commitment ||
      !opens(r.main, r.main_salt, said) ||
      !opens(r.commitment, r.salt, hidden) ||
      !(r.answer in said.options)
    ) {
      told.broken++;
      continue;
    }
    told.counted++;
    const ps = { now: said.options, all: hidden.all, play: hidden.play };
    for (const k of ['now', 'all', 'play'] as const) if (first(ps[k]) === r.answer) told.right[k]++;
    const log = (p: Record<string, number>): number => Math.log(Math.max(LEAST, p[r.answer] ?? 0));
    const own = each.get(r.user_id) ?? { now: [], all: [] };
    own.now.push(log(ps.play) - log(ps.now));
    own.all.push(log(ps.play) - log(ps.all));
    each.set(r.user_id, own);
  }
  const own = [...each.values()];
  told.people = own.filter((x) => x.now.length >= shadow.ENOUGH.each).length;
  told.over = { now: shadow.gainOf(own.map((x) => x.now)), all: shadow.gainOf(own.map((x) => x.all)) };
  told.shown = shadow.shown(told.over.now, told.over.all);
  return told;
}
