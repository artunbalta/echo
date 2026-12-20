import { json, sql, type Tx } from '@forenod/db';
import { newId, shaText } from '@forenod/record';
import { z } from 'zod';
import { Fail, iso, type Ctx } from './env.ts';
import { write } from './record.ts';
import { tidy } from './decide.ts';
import type { Client } from './checks.ts';
import type { User } from './account.ts';

/**
 * Their echo in the village, sent out by one of their own agents: “let it walk around while I am out” (the owner's instruction, 13.1).
 *
 * WHO DOES IT. What the echo has learnt of somebody is kept in their own browser, and whether it may take their place is kept with the village.
 * This side has neither. So an agent's wish is only written down here. The village's page, open in the person's own browser, picks it up, does
 * it, and brings back what came of it. With no such page open nothing goes, and the agent is told so.
 *
 * WHAT AN AGENT CAN'T DO. Switch it on: that is a switch on the person's own settings page. Make the echo bolder: what it may do there is what
 * it has earned by its own guesses (C103, C109), signed by the village, and there is no place here to say anything about it.
 *
 * WHAT IT IS NOT. Nothing that comes back is read by anything that decides what an agent may do at work (13.4). No other file reads the table,
 * and a test holds it to that.
 */
const DAY = 86_400_000;
/** How long an agent is kept waiting, in real time: for the page to pick something up, for the echo to be out, and for a look at it. */
export const WAIT = { pick: 12_000, go: 35_000, look: 9_000, step: 350 };
/** The longest the village keeps a body for somebody (STAND_IN.maxS), and a little for the clocks. */
const LONGEST = 46 * 60_000;
/** A page that took a wish up and has said nothing for this long is not there any more. */
const LOST = 60_000;
const MOST_A_DAY = 12;
/** With no page open nothing goes, and each try is written down and waited for all the same: an agent that keeps at it is told to stop. */
const MOST_ASKED = 60;
/** Why it could not go, as the page says it. */
export const WHY = ['here', 'no_yes', 'nowhere', 'offline', 'full', 'lost'] as const;
type Why = (typeof WHY)[number];
const ROOM = /^[A-Z0-9]{5}$/;
const CELL = /^[0-9a-f]{15}$/;

const ms = z.number().int().min(0).max(8_640_000_000_000);
/** One thing it met: what it was, the way it would go there in words (none: walk on), whether it did that, and how sure it was. */
const Met = z.strictObject({
  at: ms,
  what: z.string().min(1).max(200),
  way: z.string().max(200).nullable(),
  done: z.boolean(),
  sure: z.number().min(0).max(1),
});
/** A line of the story of it: what it is about, and what of it. Somebody goes by the name drawn for them in that room, whoever they are. */
const Told = z.strictObject({ at: ms, what: z.string().min(1).max(200), more: z.string().max(300) });
type Told = z.infer<typeof Told>;
export const Seen = z.strictObject({
  met: z.array(Met).max(60),
  /** lines it said for them, its own and nobody else's */ said: z.array(z.string().min(1).max(300)).max(30),
  /** where it was and whom it was with, what it took up by itself and what it left alone */ story: z
    .strictObject({
      metres: z.number().int().min(0).max(1_000_000),
      went: z.array(Told).max(12),
      with: z.array(Told).max(12),
      did: z.array(Told).max(12),
      left: z.array(Told).max(12),
    })
    .optional(),
});
export type Seen = z.infer<typeof Seen>;
/** What the page says back. What is not expected is refused and not passed over. */
export const FromPage = z.discriminatedUnion('state', [
  z.strictObject({ state: z.literal('going') }),
  z.strictObject({ state: z.literal('cannot'), why: z.enum(WHY) }),
  z.strictObject({
    state: z.literal('out'),
    cell: z.string().regex(CELL),
    room: z.string().regex(ROOM),
    place: z.string().min(1).max(60),
    /** left out when it was out already and nobody says any more */ how: z
      .enum(['plays', 'walks'])
      .optional(),
    since: ms,
    until: ms,
    who: z.string().regex(/^[0-9a-f]{64}$/),
  }),
  z.strictObject({ state: z.literal('seen'), seen: Seen }),
  z.strictObject({ state: z.literal('back'), ended: ms, seen: Seen.nullable() }),
]);
export type FromPage = z.infer<typeof FromPage>;

/** What the village's page is asked to do now. There is nothing in it about what the echo may do there. */
export interface Job {
  id: string;
  state: 'asked' | 'going' | 'out';
  /** the room they named. Left out: one of its own */ room?: string;
  since?: number;
  until?: number;
  stop?: true;
  look?: true;
}
const time = (x: unknown): number => new Date(x as string).getTime();
/** One a page took up, and that page has gone quiet since. */
const lost = (c: Ctx, w: any): boolean => w.state === 'going' && c.now() - time(w.taken_at) > LOST;
/** A wish nobody picked up in time is none any more: the agent has been told so. */
const stands = (c: Ctx, w: any): boolean => c.now() - time(w.at) < WAIT.pick * 2;
const last = (t: Tx, user: string) =>
  t.one(sql`select * from walks where user_id = ${user} order by at desc, id desc limit 1`);
export const letsOut = (u: Pick<User, 'settings'>): boolean => !!u.settings.echo_out;

/** For the village's page: whether this is switched on, and what there is to do. */
export async function door(c: Ctx, u: User | null): Promise<{ on: boolean; walk: Job | null }> {
  if (!u || u.anonymous) return { on: false, walk: null };
  const on = letsOut(u);
  const w = await c.db.as(u.id, (t) => last(t, u.id));
  if (!w) return { on, walk: null };
  const job = (state: Job['state']): Job => ({
    id: w.id,
    state,
    ...(w.room || w.asked_room ? { room: w.room ?? w.asked_room } : {}),
    ...(w.since ? { since: time(w.since), until: time(w.until) } : {}),
    ...(w.stop_at ? { stop: true as const } : {}),
    ...(w.look_at && (!w.seen_at || time(w.look_at) > time(w.seen_at)) ? { look: true as const } : {}),
  });
  if (w.state === 'asked') return { on, walk: on && stands(c, w) ? job('asked') : null };
  if (w.state === 'going') return { on, walk: lost(c, w) ? null : job('going') };
  return { on, walk: w.state === 'out' ? job('out') : null };
}
/**
 * What a page would have to hear of, in a few letters: they change when there is something new to do. Where several processes share one
 * database, the one that holds the page's line is not the one the agent spoke to, and asks for this every few seconds.
 */
export async function pulse(c: Ctx, user: string): Promise<string> {
  const w = await c.db.as(user, (t) => last(t, user));
  return w ? [w.id, w.state, w.look_at && time(w.look_at), w.stop_at && time(w.stop_at)].join(' ') : '';
}
const lines = (of: Told[]): Told[] =>
  of.map((l) => ({ ...l, what: tidy(l.what, 80), more: tidy(l.more, 120) })).filter((l) => l.what);
const clean = (s: Seen): Seen => ({
  met: s.met
    .map((m) => ({ ...m, what: tidy(m.what, 120), way: m.way === null ? null : tidy(m.way, 120) || null }))
    .filter((m) => m.what),
  said: s.said.map((x) => tidy(x, 240)).filter(Boolean),
  ...(s.story
    ? {
        story: {
          metres: s.story.metres,
          went: lines(s.story.went),
          with: lines(s.story.with),
          did: lines(s.story.did),
          left: lines(s.story.left),
        },
      }
    : {}),
});
/** The page's word on a walk. Two pages may be open: only the first to take it up gets to do it. */
export async function fromPage(c: Ctx, u: User, id: string, b: FromPage): Promise<{ ok: true }> {
  const now = iso(c.now());
  const r = await c.db.as(u.id, async (t) => {
    const w = await t.one(sql`select * from walks where id = ${id} and user_id = ${u.id} for update`);
    if (!w) throw new Fail(404, 'not_found');
    const must = (...s: string[]): void => {
      if (!s.includes(w.state)) throw new Fail(409, 'too_late', 'This one has moved on.');
    };
    const src = { agent: 'web', ...(w.client ? { client: w.client } : {}) };
    if (b.state === 'going') {
      must('asked');
      await t.run(sql`update walks set state = 'going', taken_at = ${now} where id = ${id}`);
    } else if (b.state === 'cannot') {
      must('going');
      await t.run(sql`update walks set state = 'cannot', why = ${b.why}, ended_at = ${now} where id = ${id}`);
    } else if (b.state === 'out') {
      // a slow page may still bring it off after its agent was told that it had not
      if (w.why !== 'lost') must('going');
      // the village's clock and this one may differ a little. A keeping never lasts longer than the village lets it
      const since = Math.min(b.since, c.now() + 60_000);
      const until = Math.min(Math.max(b.until, since), since + LONGEST);
      await t.run(
        sql`update walks set state = 'out', why = null, ended_at = null, cell = ${b.cell}, room = ${b.room}, place = ${tidy(b.place, 60)}, how = ${b.how ?? null}, who = ${b.who}, since = ${iso(since)}, until = ${iso(until)} where id = ${id}`,
      );
      await write(t, c, u.id, [{ type: 'echo.out', source: src, data: { walk: id } }]);
    } else if (b.state === 'seen') {
      must('out');
      if (letsOut(u))
        await t.run(sql`update walks set seen = ${json(clean(b.seen))}, seen_at = ${now} where id = ${id}`);
    } else {
      must('out', 'going');
      await back(t, c, u, w, b.ended, b.seen && clean(b.seen));
    }
    return { ok: true as const };
  });
  c.bus.send(u.id, { kind: 'walk' });
  return r;
}
/** It is back: what it did stays with its person for as long as the switch stays on. */
async function back(t: Tx, c: Ctx, u: User, w: any, ended: number, seen: Seen | null): Promise<void> {
  const kept = letsOut(u) ? (seen ?? (w.seen as Seen | null)) : null;
  await t.run(
    sql`update walks set state = 'back', ended_at = ${iso(Math.min(ended, c.now()))}, seen = ${kept ? json(kept) : null}, seen_at = ${iso(c.now())}, who = null where id = ${w.id}`,
  );
  await write(t, c, u.id, [
    {
      type: 'echo.back',
      source: { agent: 'web' },
      data: { walk: w.id, ...(kept ? { met: kept.met.length } : {}) },
    },
  ]);
}
/** The fingerprint a page leaves with a walk: the village knows whose echo it was, and this side never learns their name there. */
export const fingerprint = (walk: string, subject: string): string =>
  shaText(`forenod-walk|${walk}|${subject}`);
/**
 * The village says itself that an echo is back (its room ends the keeping and reports it), for when the page that sent it has been shut
 * since. Whose it was is found by the fingerprint that page left. Nothing happens when there is none.
 */
export async function fromVillage(
  c: Ctx,
  r: { subject: string; room: string; ended: number },
  said: Seen,
): Promise<boolean> {
  const open = await c.db.all(
    sql`select id, user_id, who from walks where state = 'out' and room = ${r.room} and who is not null order by at desc limit 50`,
  );
  const w = open.find((x) => x.who === fingerprint(x.id as string, r.subject));
  if (!w) return false;
  const u = await c.db.one(sql`select * from users where id = ${w.user_id}`);
  if (!u) return false;
  const user = { ...u, settings: u.settings ?? {} } as unknown as User;
  const seen = Seen.safeParse(said);
  await c.db.as(user.id, async (t) => {
    const own = await t.one(sql`select * from walks where id = ${w.id} and state = 'out' for update`);
    if (own) await back(t, c, user, own, r.ended, seen.success ? clean(seen.data) : null);
  });
  c.bus.send(user.id, { kind: 'walk' });
  return true;
}
/** Switching it on is a yes of its own, and off takes everything back: an echo that is out is called home, and what it did is deleted. */
export async function switched(c: Ctx, u: User, on: boolean): Promise<void> {
  await c.db.as(u.id, async (t) => {
    await write(t, c, u.id, [
      {
        type: on ? 'consent.granted' : 'consent.revoked',
        source: { agent: 'web' },
        data: { what: 'village' },
      },
    ]);
    if (on) return;
    await t.run(sql`delete from walks where user_id = ${u.id} and state not in ('going', 'out')`);
    await t.run(
      sql`update walks set seen = null, stop_at = ${iso(c.now())} where user_id = ${u.id} and state in ('going', 'out')`,
    );
  });
  c.bus.send(u.id, { kind: 'walk' });
}
export async function forget(c: Ctx, u: User): Promise<void> {
  await c.db.as(u.id, (t) =>
    t.run(sql`delete from walks where user_id = ${u.id} and state not in ('going', 'out')`),
  );
}
/** Every walk that is kept, for the file somebody takes with them. */
export async function* fileOf(c: Ctx, user: string): AsyncGenerator<string> {
  const rows = await c.db.as(user, (t) =>
    t.all(
      sql`select client, state, why, asked_room, place, room, how, since, until, ended_at, seen, at from walks where user_id = ${user} order by at, id`,
    ),
  );
  for (const r of rows) yield JSON.stringify({ kind: 'beside', what: 'walk', ...r }) + '\n';
}
/** For their own settings page: the last few walks, as they were told of. The page has the words for the rest. */
export interface Past {
  id: string;
  out: boolean;
  client: string | null;
  place: string;
  room: string;
  watch: string;
  since: string;
  until: string;
  seen: Seen | null;
}
/** Where their own browser can watch it while it is out. */
const watch = (c: Ctx, w: any): string => `${c.env.app}/watch/${w.cell}?room=${w.room}`;
export async function walksOf(c: Ctx, u: User): Promise<Past[]> {
  const rows = await c.db.as(u.id, (t) =>
    t.all(
      sql`select * from walks where user_id = ${u.id} and state in ('out', 'back') order by at desc, id desc limit 5`,
    ),
  );
  return rows.map((w) => ({
    id: w.id,
    out: w.state === 'out' && !gone(c, w),
    client: w.client,
    place: w.place,
    room: w.room,
    watch: watch(c, w),
    since: iso(time(w.since)),
    until: iso(time(w.ended_at ?? w.until)),
    seen: w.seen ?? null,
  }));
}

/** What an agent is told. Words it can pass on as they are, and what to do with them. */
export interface Walk {
  state: 'out' | 'back' | 'not_out' | 'cannot';
  say: string;
  next: string;
  room?: string;
  watch?: string;
  since?: string;
  /** when it was back, or when it is back at the latest */ until?: string;
  /** metres */ walked?: number;
  went?: string[];
  with?: string[];
  met?: number;
  did?: string[];
  held_back?: string[];
  said?: string[];
}
const NOTHING_TO_DO = 'Tell them in one line if they asked for it, and go on with your work.';
const ONLY_A_GAME = 'What it does there is a game. It says nothing about what you may do here.';
const clock = (u: User, at: number): string =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: u.tz || 'UTC' }).format(
    at,
  );
const many = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`;
const list = (of: string[]): string =>
  of.length < 2 ? (of[0] ?? '') : `${of.slice(0, -1).join(', ')} and ${of.at(-1)}`;
/** Where somebody opens the village. */
const village = (c: Ctx): string => `${c.env.app}/village`;
const cannot = (c: Ctx, why: Why | 'off' | 'shut'): Walk => {
  const [say, next] = {
    off: [
      `They have not let their agents send their echo out. Only they can, on their own settings page: ${c.env.app}/app/settings#village`,
      'Tell them once where that is, and leave it there.',
    ],
    shut: [
      'The village is not open in their browser, so their echo cannot go. What it has learnt of them is kept there and nowhere else.',
      `Tell them that it takes a page of the village that they have walked into (${village(c)}) and can leave open in the background. Then ask again.`,
    ],
    here: ['They are in the village themselves right now, so nobody has to take their place.', NOTHING_TO_DO],
    no_yes: [
      'They have not let their echo take their place in the village. That is a yes of its own, and only they can give it: in the village, under “Play with friends”, “When you leave”.',
      'Tell them once where that is, and leave it there.',
    ],
    nowhere: [
      'Where they have the village open there are no rooms an echo could stay in. Drurnscree has them.',
      NOTHING_TO_DO,
    ],
    offline: [
      'The rooms of the village cannot be reached right now.',
      'Say so, and do not try again for a while.',
    ],
    full: ['That room is full.', 'Say so. Without a room it goes to one of its own.'],
    lost: [
      'Their page tried to send it, and the village did not take it.',
      'Say so, and do not try again for a while.',
    ],
  }[why] as [string, string];
  return { state: 'cannot', say, next };
};
const HOW = {
  plays: 'It plays as it has learnt them. ',
  walks:
    'It walks their own way back: it has not learnt them well enough to play yet, or it plays in two other rooms already. ',
};
function told(c: Ctx, u: User, w: any): Walk {
  const seen = (w.seen ?? null) as Seen | null;
  const out = w.state === 'out' && time(w.until) > c.now();
  const at = (x: number): string => clock(u, x);
  const sure = (p: number): string => `${Math.round(p * 100)}% sure`;
  const did = seen?.met.filter((m) => m.done && m.way) ?? [];
  const held = seen?.met.filter((m) => !m.done && m.way) ?? [];
  const on = (seen?.met.length ?? 0) - did.length - held.length;
  const story = seen?.story;
  const where = story
    ? [
        `It ${out ? 'has walked' : 'walked'} ${story.metres} m${story.went.length ? `, with ${many(story.went.length, 'stop', 'stops')} on the way` : ''}.`,
        story.with.length ? `It was with ${list(story.with.map((l) => l.what))}.` : '',
        story.did.length ? `It took up ${many(story.did.length, 'thing', 'things')} of its own accord.` : '',
        story.left.length
          ? `It left ${many(story.left.length, 'thing', 'things')} alone that it may not do yet.`
          : '',
      ]
    : [];
  const what = !seen
    ? out
      ? 'What it has met so far is in their browser.'
      : 'What it did is kept in the village, and comes here when that is open in their browser again.'
    : [
        ...where,
        seen.met.length
          ? `It met ${many(seen.met.length, 'thing', 'things')} on its way: ${[
              did.length ? `did something about ${did.length}` : '',
              held.length ? `held back at ${held.length}, where it is not sure enough of them yet` : '',
              on ? `walked on past ${on}` : '',
            ]
              .filter(Boolean)
              .join(', ')}.`
          : seen.said.length || story
            ? ''
            : `It ${out ? 'has met' : 'met'} nothing on its way${out ? ' yet' : ''}.`,
        seen.said.length ? `It said ${many(seen.said.length, 'line', 'lines')} for them.` : '',
      ]
        .filter(Boolean)
        .join(' ');
  const line = (l: Told): string => [l.what, l.more].filter(Boolean).join(' · ');
  // what came to it and what it took up itself, in the order it happened
  const both = (met: typeof did, say: (m: (typeof did)[number]) => string, own: Told[] = []): string[] =>
    [...met.map((m) => ({ at: m.at, say: say(m) })), ...own.map((l) => ({ at: l.at, say: line(l) }))]
      .sort((a, b) => a.at - b.at)
      .map((x) => `${at(x.at)} ${x.say}`);
  const place = `${w.place}, room ${w.room}`;
  return {
    state: out ? 'out' : 'back',
    say: out
      ? `Their echo is in ${place}, since ${at(time(w.since))}. It comes back by itself at ${at(time(w.until))} at the latest. ${w.how ? HOW[w.how as keyof typeof HOW] : ''}${what}`
      : `Their echo is back from ${place}, where it was from ${at(time(w.since))} to ${at(time(w.ended_at ?? w.until))}. ${what}`,
    next: `${seen && (did.length || held.length || seen.said.length || story) ? 'Tell them in two or three lines where it was, whom it was with, what it did and where it was not sure. Anything that was not them they can say so of in the village.' : NOTHING_TO_DO} ${ONLY_A_GAME}`,
    room: w.room,
    ...(out ? { watch: watch(c, w) } : {}),
    since: iso(time(w.since)),
    until: iso(time(w.ended_at ?? w.until)),
    ...(seen
      ? {
          ...(story ? { walked: story.metres, went: story.went.map(line), with: story.with.map(line) } : {}),
          met: seen.met.length,
          did: both(did, (m) => `${m.what}: ${m.way} (${sure(m.sure)})`, story?.did),
          held_back: both(
            held,
            (m) => `${m.what}: it would have said “${m.way}” (${sure(m.sure)}), and walked on`,
            story?.left,
          ),
          said: seen.said,
        }
      : {}),
  };
}
/** Wait for the page, in real time. The agent's call stays open for as long as that takes, and no longer than its limit. */
async function until(c: Ctx, u: User, id: string, limit: number, done: (w: any) => boolean): Promise<any> {
  const end = Date.now() + limit;
  for (;;) {
    const w = await c.db.as(u.id, (t) => t.one(sql`select * from walks where id = ${id}`));
    if (!w || done(w) || Date.now() >= end) return w;
    await new Promise((ok) => setTimeout(ok, WAIT.step));
  }
}
/** One that says it is out and is not any more: its time is up and nobody has told yet. */
const gone = (c: Ctx, w: any): boolean => w.state === 'out' && time(w.until) <= c.now();

export async function send(c: Ctx, u: User, cl: Client, o: { room?: string }): Promise<Walk> {
  if (!letsOut(u)) return cannot(c, 'off');
  const room = o.room?.trim().toUpperCase();
  if (room !== undefined && !ROOM.test(room))
    throw new Fail(400, 'bad_room', 'A room has a code of five letters.');
  const made = await c.db.as(u.id, async (t): Promise<{ w?: any; id?: string }> => {
    // of two that are sent at the same moment the second waits here, and finds the first one written down
    await t.one(sql`select id from users where id = ${u.id} for update`);
    const w = await last(t, u.id);
    if (w?.state === 'out' && !gone(c, w)) return { w };
    // one is on its way already: there is one echo, so whoever asks again waits for that one, and is told the same of it
    if ((w?.state === 'asked' && stands(c, w)) || (w?.state === 'going' && !lost(c, w))) return { id: w.id };
    const n = (await t.one(
      sql`select count(*)::int as all, count(*) filter (where state <> 'missed')::int as went from walks where user_id = ${u.id} and at > ${iso(c.now() - DAY)}`,
    ))! as { all: number; went: number };
    if (n.went >= MOST_A_DAY || n.all >= MOST_ASKED)
      throw new Fail(
        429,
        'slow_down',
        n.went >= MOST_A_DAY
          ? 'Their echo has been out often enough today.'
          : 'This has been asked often enough today.',
        { retry_after: 3600 },
      );
    const id = newId('wlk');
    await t.run(
      sql`insert into walks (id, user_id, client, asked_room, at) values (${id}, ${u.id}, ${cl.name}, ${room ?? null}, ${iso(c.now())})`,
    );
    return { id };
  });
  if (made.w) {
    const r = told(c, u, made.w);
    return { ...r, say: `It is out already. ${r.say}` };
  }
  const id = made.id!;
  c.bus.send(u.id, { kind: 'walk' });
  let w = await until(c, u, id, WAIT.pick, (x) => x.state !== 'asked');
  if (w?.state === 'asked') {
    // nobody picked it up, and nobody may any more
    await c.db.as(u.id, (t) =>
      t.run(
        sql`update walks set state = 'missed', ended_at = ${iso(c.now())} where id = ${id} and state = 'asked'`,
      ),
    );
    w = await until(c, u, id, 0, () => true);
  }
  if (w?.state === 'missed') return cannot(c, 'shut');
  w = await until(c, u, id, WAIT.go, (x) => x.state !== 'going');
  if (w?.state === 'going') {
    await c.db.as(u.id, (t) =>
      t.run(
        sql`update walks set state = 'cannot', why = 'lost', ended_at = ${iso(c.now())} where id = ${id} and state = 'going'`,
      ),
    );
    w = await until(c, u, id, 0, () => true);
  }
  if (!w || w.state === 'cannot') return cannot(c, (w?.why ?? 'lost') as Why);
  return told(c, u, w);
}
const never: Walk = {
  state: 'not_out',
  say: 'Their echo has not been sent out by any of their agents.',
  next: NOTHING_TO_DO,
};
/** What it did, as far as it is known now. While it is out the page is asked to have a look first. */
export async function recap(c: Ctx, u: User): Promise<Walk> {
  if (!letsOut(u)) return cannot(c, 'off');
  let w = await c.db.as(u.id, (t) =>
    t.one(
      sql`select * from walks where user_id = ${u.id} and state in ('out', 'back') order by at desc, id desc limit 1`,
    ),
  );
  if (!w) return never;
  if (w.state === 'out') {
    await c.db.as(u.id, (t) =>
      t.run(
        sql`update walks set look_at = ${iso(c.now())}, seen_at = null where id = ${w!.id} and state = 'out'`,
      ),
    );
    c.bus.send(u.id, { kind: 'walk' });
    w = (await until(c, u, w.id as string, WAIT.look, (x) => !!x.seen_at)) ?? w;
  }
  return told(c, u, w);
}
export async function stop(c: Ctx, u: User): Promise<Walk> {
  if (!letsOut(u)) return cannot(c, 'off');
  const not = (say: string): Walk => ({ state: 'not_out', say, next: NOTHING_TO_DO });
  let w: any = await c.db.as(u.id, (t) => last(t, u.id));
  if (w?.state === 'asked') {
    await c.db.as(u.id, (t) =>
      t.run(
        sql`update walks set state = 'missed', ended_at = ${iso(c.now())} where id = ${w.id} and state = 'asked'`,
      ),
    );
    return not('It had not gone yet, and will not go now.');
  }
  if (!w || !['out', 'going'].includes(w.state) || gone(c, w) || lost(c, w))
    return not('Their echo is not out.');
  await c.db.as(u.id, (t) => t.run(sql`update walks set stop_at = ${iso(c.now())} where id = ${w.id}`));
  c.bus.send(u.id, { kind: 'walk' });
  w = await until(c, u, w.id, WAIT.pick, (x) => !['out', 'going'].includes(x.state));
  if (w?.state === 'back') return told(c, u, w);
  if (!w || w.state !== 'out') return not('Their echo is not out.');
  return {
    ...told(c, u, w),
    say: `It cannot be called back from here: the village is not open in their browser any more. It comes back by itself at ${clock(u, time(w.until))} at the latest, and earlier if they open the village.`,
    next: 'Tell them so in one line.',
  };
}
