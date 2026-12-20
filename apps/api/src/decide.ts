import { json, sql, type Tx } from '@forenod/db';
import {
  WAYS,
  act,
  askOf,
  becauseText,
  becauseTold,
  byId,
  itemOf,
  openBecause,
  packBecause,
  why,
  type Fork,
  type Lang,
  type Situation,
} from '@forenod/game';
import { newId, seal, short, type SealedPayload } from '@forenod/record';
import { redactText } from '@forenod/taxonomy';
import { forkOf } from '@forenod/taxonomy/reviews.ts';
import { z } from 'zod';
import { Fail, iso, type Ctx } from './env.ts';
import { write } from './record.ts';
import { knownOf, type ForkData, type Known } from './person.ts';
import { askEcho, handleOf, heard, isOwn } from './lend.ts';
import * as dark from './shadow.ts';
import type { Client } from './checks.ts';
import type { User } from './account.ts';

/**
 * A fork in somebody's own project: their agent could go two ways or more, and asks which one they would take. It is told when the
 * record bears it and nothing happens yet: a draft, a plan, a file or code that can still be changed. Where the record does not say,
 * the agent makes the small ones its own call rather than stop them for it, and asks about the rest. Whatever was chosen without them
 * is laid before them in the evening, next to the envelope that was sealed at that moment.
 */
const word = z.string().trim().min(1).max(40);
/** What going on does before the person has looked at it. Only where that is nothing can a choice be made for them. */
export const AT_ONCE = ['nothing', 'reaches_people', 'spends_money', 'cannot_be_undone'] as const;
export const ForkIn = z.object({
  title: z.string().trim().min(2).max(80),
  situation: z.string().trim().min(3).max(700),
  options: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(90),
        for: z.array(word).max(6).optional(),
        against: z.array(word).max(6).optional(),
      }),
    )
    .min(2)
    .max(4),
  project: z.string().trim().max(60).optional(),
  at_once: z.enum(AT_ONCE),
  affects_others: z.boolean().optional(),
  seen_by_others: z.boolean().optional(),
  hurry: z.boolean().optional(),
  stakes: z.enum(['low', 'medium', 'high']).optional(),
  away: z.boolean().optional(),
  /** the way on the agent would take itself, in the words of its label */ yours: z
    .string()
    .trim()
    .max(90)
    .optional(),
  /** whose echo is asked, when a teammate has lent theirs: its name in the team (lend.ts) */ as: z
    .string()
    .trim()
    .max(40)
    .optional(),
});
export type ForkIn = z.infer<typeof ForkIn>;
export interface Decided {
  /** the lent echo that answered. Left out when it is their own. */ as?: string;
  /**
   * take: go on with this one, it is what they would do. your_call: nobody knows, and it is too small to stop them for, so the agent
   * chooses. ask: stop and ask them. wait: they are away and it is theirs, so leave it for tonight.
   */
  answer: 'take' | 'your_call' | 'ask' | 'wait';
  /** the way on they would take, when the answer is take */ take?: string;
  p?: number;
  /** false: closer to a guess than to knowing them */ sure?: boolean;
  why: string;
  next: string;
  seal_id: string;
  sealed: string;
  /** what they have settled themselves since this app last asked */ settled: Settled[];
}
export interface Settled {
  /** whose echo it was, when a teammate has lent theirs: then “they” is that teammate */ as?: string;
  title: string;
  they_chose: string;
  /** what the agent had gone on with, for them or by itself */ you_took?: string;
  same?: boolean;
}
const DAY = 86_400_000;
/** How many forks may wait at once, and for how long they are worth asking about. */
export const FORKS = {
  waiting: 40,
  days: 14,
  sitting: 7,
  /** how many choices may be made for them before they have looked at any of them, and how many while they are away */ unseen: 7,
  unseenAway: 20,
} as const;
export const tidy = (s: string, n: number): string =>
  redactText(s)
    .replace(/[\u0000-\u001f\u007f<>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
/** These nearly always reach somebody or cost something. The others are as often a part of what is being made: “merge the two pages”. */
const OUT = 'send|e-?mail|text|tell|notify|publish|pay|buy|book|reserve|rent|sign|cancel|invite|apply for';
const MAYBE = 'post|push|merge|release|ship|launch|share|order|deploy|submit|accept|delete|message';
const NOW = '(?:now|today|tonight|at once|right away|immediately)';
const DEED = new RegExp(
  [
    `^(?:${OUT})(?:\\s+(?:it|them|this|that|these|the|my|your|our|his|her|their|every\\w+|all)(?:\\s|$)|$)`,
    `^(?:${MAYBE})(?:\\s+(?:it|them|this|that)(?:\\s|$)|$)`,
    '^call\\s+(?:him|her|them|every\\w+)(?:\\s|$)',
    `^(?:${OUT}|${MAYBE}|call)\\s.*\\s${NOW}$`,
    '(?:^|\\s)(?:gönder|yolla|yayınla|öde|satın al|imzala|iptal et|duyur|(?:mail|mesaj) at|haber ver|başvur)(?:elim|alım)?(?:\\s+gitsin)?$',
    '(?:^|\\s)(?:şimdi|hemen|bugün)\\s(?:.*\\s)?(?:paylaş|ara|sil|al|birleştir)$',
  ].join('|'),
  'iu',
);
const LATER =
  /(?:^|\s)(?:weekly|monthly|daily|yearly|per|each|after|before|if|when|once|later|only|by|every (?:day|week|month|year)|haftada|ayda|günde|yılda|aylık|haftalık|günlük|yıllık|her (?:gün|hafta|ay|yıl)|sonra|önce|yalnız|sadece)(?:\s|$)/iu;
/**
 * A way on that reads as a deed done at once, whatever the agent says about it: “Send it now”, “Pay the deposit”, “Şimdi gönder”. A plan
 * that only mentions one is none: “Tell everyone that morning”, “Publish weekly”, “Haftada bir yayınla”.
 */
export const reaches = (label: string): boolean => {
  const l = label.trim().replace(/[.!?…]+$/, '');
  return l.split(/\s+/).length <= 5 && DEED.test(l) && !LATER.test(l);
};
const UNDO = {
  nothing: 'easy',
  reaches_people: 'hard',
  spends_money: 'hard',
  cannot_be_undone: 'irreversible',
} as const;
export const situationOf = (x: ForkIn): Partial<Situation> => ({
  reversibility: UNDO[x.at_once],
  ...(x.hurry === undefined ? {} : { time_pressure: x.hurry ? 'high' : 'none' }),
  ...(x.affects_others === undefined ? {} : { cost_bearer: x.affects_others ? 'both' : 'self' }),
  ...(x.seen_by_others === undefined ? {} : { observed: x.seen_by_others }),
  ...(x.stakes ? { stakes: x.stakes } : {}),
  ...(x.away === undefined ? {} : { can_ask: !x.away }),
});
/** Why it stays theirs, when going on does something at once. */
const THEIRS: Record<Exclude<ForkIn['at_once'], 'nothing'>, [string, string]> = {
  reaches_people: [
    'It reaches other people at once, so this one is theirs.',
    'Hemen başkalarına ulaşıyor, buna kendisi karar verir.',
  ],
  spends_money: [
    'It spends money at once, so this one is theirs.',
    'Hemen para harcıyor, buna kendisi karar verir.',
  ],
  cannot_be_undone: [
    'It can’t be taken back, so this one is theirs.',
    'Geri alınamıyor, buna kendisi karar verir.',
  ],
};
/** What the record has to bear before a choice is made for somebody: they have played a little or brought their own past along, and the guess stands clear of a coin toss. */
export const BEARS = { choices: 8, ways: 3 } as const;
export const bearsOn = (kn: Known): boolean =>
  kn.choices + kn.past >= BEARS.choices && kn.est.point.ways >= BEARS.ways;
/** Sure: for a pair of ways on, better than two to one. */
export const clear = (n: number): number => 0.5 + 0.36 / n;
/** Leaning: more likely than not by a margin. Enough for a small step that can be taken back, never for a large one. */
const leaning = (n: number): number => 0.5 + 0.16 / n;
/** Nothing they have answered bears on it: the best guess is no better than picking any. */
const blank = (p: number, n: number): boolean => p < 1 / n + 0.04;
/** What an agent went on with before they had a look: the guess, or its own choice. Nothing while it waits. */
export const went = (d: ForkData): string | undefined => (d.taken ? d.pick : d.alone ? d.own : undefined);
/** How far the guesses about forks have run ahead of what then happened. It raises the bar, and never lowers it. */
export async function ahead(t: Tx, user: string): Promise<number> {
  const r = (await t.one(
    sql`select count(*)::int as n, coalesce(sum(p - hit), 0)::float8 as gap from (select (data->>'p')::float8 as p, (data->>'pick' = answer)::int as hit from questions where user_id = ${user} and kind in ('fork', 'lent') and status = 'answered' order by answered_at desc limit 40) x`,
  ))!;
  return Math.min(0.25, Math.max(0, r.gap / (r.n + 6)));
}
/** Where an earlier choice is named by the title of the fork it was, or by what one of their own old reviews was about. */
export async function titled(
  t: Tx,
  b: ReturnType<typeof openBecause>,
  l: Lang,
): Promise<(id: string, option: string) => { title: string; chose: string } | undefined> {
  if (!b?.from || byId.has(b.from)) return () => undefined;
  // what they ask for in reviews more than others do: not one remark but the habit (packages/game, past.ts)
  if (b.from.startsWith('ask.'))
    return (id, o) => {
      const f = forkOf(askOf(id, o) ?? '', l);
      return f
        ? {
            title: l === 'tr' ? 'İncelemelerinde istediğin' : 'What you ask for in reviews',
            chose: f.options[0]!.label,
          }
        : undefined;
    };
  if (b.from.startsWith('lrn_')) {
    // they may have taken it back since: then there is nothing to name
    const f = forkOf((await t.one(sql`select kind from learnt where id = ${b.from}`))?.kind ?? '', l);
    return (_, o) => (f ? { title: f.title, chose: f.options[WAYS.indexOf(o)]?.label ?? '' } : undefined);
  }
  const q = await t.one(sql`select data from questions where id = ${b.from} and kind in ('fork', 'lent')`);
  const d = q?.data as ForkData | undefined;
  return (_, o) => d && { title: d.title, chose: d.options[WAYS.indexOf(o)]?.label ?? '' };
}
/** The two largest parts of a guess, in a sentence: “You help. “Ninety steps”: Take the other end.” */
export async function reason(
  t: Tx,
  why: string | undefined,
  l: Lang,
): Promise<{ line: string; title?: string; chose?: string } | null> {
  const b = openBecause(why);
  return becauseText(b, l, await titled(t, b, l));
}
export const plain = (s: string): string =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export const sameWays = (a: Fork['options'], b: Fork['options']): boolean =>
  a.length === b.length && a.every((x) => b.some((y) => y.label === x.label));

/** A fork as an agent has put it, cleaned of secrets, names and signs, in the shape the point reads. */
export function forkFrom(x: ForkIn): Fork {
  const fork: Fork = {
    title: tidy(x.title, 80),
    text: tidy(x.situation, 600),
    options: x.options.map((o) => ({
      label: tidy(o.label, 90),
      for: (o.for ?? []).map((w) => tidy(w, 40)).filter(Boolean),
      against: (o.against ?? []).map((w) => tidy(w, 40)).filter(Boolean),
    })),
    situation: situationOf(x),
  };
  const labels = fork.options.map((o) => o.label);
  if (new Set(labels).size < labels.length || labels.some((w) => !w) || !fork.title)
    throw new Fail(400, 'bad_fork', 'It needs a title and at least two different ways on.');
  return fork;
}

export async function decide(c: Ctx, u: User, cl: Client, x: ForkIn, l: Lang): Promise<Decided> {
  // somebody else's echo is asked by its name, and never answered by this person's own
  if (x.as && !(await isOwn(c, u.id, handleOf(x.as)))) return askEcho(c, u, cl, x, l);
  const say = (en: string, tr: string): string => (l === 'tr' ? tr : en);
  const fork = forkFrom(x);
  const labels = fork.options.map((o) => o.label);
  const out = await c.db.as(u.id, async (t) => {
    const hour = await t.one(
      sql`select count(*)::int as n from questions where user_id = ${u.id} and kind = 'fork' and created_at > ${iso(c.now() - 3_600_000)}`,
    );
    if (hour!.n >= 60)
      throw new Fail(429, 'slow_down', 'Too many forks in the last hour.', { retry_after: 600 });
    const settled = await settledFor(t, u, cl);
    // the same fork again: they may have answered it by now, and it is never put to them twice
    const old = (
      await t.all(
        sql`select * from questions where user_id = ${u.id} and kind = 'fork' and client = ${cl.name} and lower(data->>'title') = ${fork.title.toLowerCase()} and status <> 'dropped' and created_at > ${iso(c.now() - FORKS.days * DAY)} order by created_at desc limit 5`,
      )
    ).find((q) => sameWays(q.data.options, fork.options));
    if (old?.status === 'answered') {
      const d = old.data as ForkData;
      const s = (await t.one(sql`select commitment from seals where id = ${d.seal}`))!;
      const had = went(d);
      const other = had && had !== old.answer ? d.options[WAYS.indexOf(had)]?.label : undefined;
      return {
        answer: 'take' as const,
        take: d.options[WAYS.indexOf(old.answer)]!.label,
        sure: true,
        why: say('They settled this themselves.', 'Buna kendisi karar verdi.'),
        next: other
          ? `This is their own answer and not a guess. It is not the way you had gone, which was “${other}”: tell them, and change it if they want that.`
          : 'This is their own answer and not a guess. Go on with it if your own rules allow it.',
        seal_id: d.seal,
        sealed: short(s.commitment),
        settled,
        told: null,
      };
    }
    const kn = await knownOf(t, u.id);
    const id = old?.id ?? newId('qst');
    // asked about again, it is still the question that was sealed: what was told then is told now
    const was = old?.data as ForkData | undefined;
    const item = itemOf(id, was ?? fork);
    const a = act(item, kn.est);
    const pick = was?.pick ?? a.option;
    const p = was?.p ?? a.p;
    const ways = (was ?? fork).options;
    const label = ways[WAYS.indexOf(pick)]!.label;
    const n = ways.length;
    const S = u.settings;
    const shut = !!(S.pilot || S.paused || c.env.hold);
    const bears = bearsOn(kn);
    const over = await ahead(t, u.id);
    const sure = p >= clear(n) + over;
    const tilts = p >= leaning(n) + over;
    const leans = tilts && x.stakes !== 'high';
    // nobody's agent runs far ahead of them: after a sitting's worth they look first
    const ran = (await t.one(
      sql`select count(*)::int as n from questions where user_id = ${u.id} and kind = 'fork' and status in ('open', 'shown') and (data->>'taken')::boolean and id <> ${id}`,
    ))!.n as number;
    const unseen = ran >= (x.away ? FORKS.unseenAway : FORKS.unseen);
    const deed = labels.find(reaches);
    const heavy = x.at_once !== 'nothing' || deed !== undefined;
    const free = !shut && !heavy;
    // asked once more, it is told what it was told the first time
    const take = free && bears && (!!was?.taken || (!was?.alone && !unseen && (sure || leans)));
    // small enough to be changed tonight: the agent makes it its own call and does not stop them for it
    const small = x.stakes === 'low' || (!!x.away && x.stakes !== 'high');
    const alone = free && !take && small;
    const mine = x.yours ? ways.findIndex((o) => plain(o.label) === plain(tidy(x.yours!, 90))) : -1;
    const own = alone && mine >= 0 ? WAYS[mine] : undefined;
    const answer: Decided['answer'] = take ? 'take' : alone ? 'your_call' : x.away ? 'wait' : 'ask';

    let sealId = was?.seal;
    let commitment: string;
    const now = iso(c.now());
    const src = { agent: 'mcp', client: cl.name };
    if (old && was && sealId) {
      commitment = (await t.one(sql`select commitment from seals where id = ${sealId}`))!.commitment;
      if ((take && !was.taken) || (alone && (!was.alone || (own && own !== was.own))))
        await t.run(
          sql`update questions set data = data || ${json(take ? { taken: true } : { alone: true, ...(own ? { own } : {}) })} where id = ${id}`,
        );
    } else {
      const hidden = await dark.guess(t, u, kn.est, item); // sealed beside this one and told to nobody; nothing below reads it
      const payload: SealedPayload = {
        seal_id: newId('seal'),
        request: id,
        model: 'game-v2',
        p: a.p,
        guess: a.option,
        recommendation: take || alone ? 'act_and_tell' : 'ask',
        baseline_rule_p: Math.round(1e4 / n) / 1e4,
        options: a.probs,
        ...(a.because ? { why: packBecause(a.because) } : {}),
        ...(hidden ? { shadow: hidden.commitment } : {}),
        created_at: now,
      };
      const s = seal(payload);
      sealId = payload.seal_id;
      commitment = s.commitment;
      await t.run(
        sql`insert into seals (id, user_id, kind, ref, commitment, salt, payload, created_at) values (${sealId}, ${u.id}, 'mcp', ${id}, ${commitment}, ${s.salt}, ${json(payload)}, ${now})`,
      );
      const data: ForkData = {
        ...fork,
        project: x.project ? tidy(x.project, 60) : null,
        seal: sealId,
        pick: a.option,
        p: a.p,
        taken: take,
        ...(alone ? { alone } : {}),
        ...(own ? { own } : {}),
      };
      await t.run(
        sql`insert into questions (id, user_id, kind, data, client, created_at) values (${id}, ${u.id}, 'fork', ${json(data)}, ${cl.name}, ${now})`,
      );
      if (hidden) await dark.keep(t, u.id, id, hidden, now);
      // only so many can wait: the ones that were waiting longest make room
      await t.run(
        sql`update questions set status = 'dropped' where user_id = ${u.id} and kind = 'fork' and status in ('open', 'shown') and id not in (select id from questions where user_id = ${u.id} and kind = 'fork' and status in ('open', 'shown') order by created_at desc limit ${FORKS.waiting})`,
      );
      await write(t, c, u.id, [
        {
          type: 'mcp.question',
          source: src,
          data: { question: id, options: n, fork: true, taken: take, ...(alone ? { alone } : {}) },
        },
        {
          type: 'prediction.sealed',
          source: src,
          data: { seal_id: sealId, request: id, commitment, sealed_by: 'server' },
        },
      ]);
    }
    const because = take ? why(item, pick, kn.est) : null;
    return {
      answer,
      ...(take ? { take: label, sure, ...(S.hide_p ? {} : { p: Math.round(p * 100) / 100 }) } : {}),
      why: take
        ? because
          ? becauseTold(because, l)
          : say(
              'Their answers lean this way, though no single one carries it.',
              'Cevapları bu yana eğiliyor, ama tek başına hiçbiri belirleyici değil.',
            )
        : S.paused || c.env.hold
          ? say(
              'They have paused this, so everything is asked.',
              'Forenod’u durdurdu, her şey ona soruluyor.',
            )
          : S.pilot
            ? say('The guess stays sealed until they answer.', 'Tahmin, o cevap verene kadar mühürlü.')
            : x.at_once !== 'nothing'
              ? say(...THEIRS[x.at_once])
              : deed !== undefined
                ? say(
                    `“${deed}” reads as something done at once, so this one is theirs.`,
                    `“${deed}” hemen olacak bir iş gibi okunuyor, buna kendisi karar verir.`,
                  )
                : !bears
                  ? say(
                      `They have answered ${kn.choices + kn.forks} questions so far${kn.past ? `, and ${kn.past} choices were read out of their past reviews` : ''}, which is too few to choose for them.`,
                      `Şimdiye kadar ${kn.choices + kn.forks} soru cevapladı${kn.past ? `, geçmiş incelemelerinden de ${kn.past} seçim okundu` : ''}. Onun yerine seçmek için az.`,
                    )
                  : unseen && (sure || leans)
                    ? say(
                        `They have not looked at the last ${ran} choices made for them yet, so no more are made for them until they do.`,
                        `Onun yerine yapılan son ${ran} seçime henüz bakmadı. Bakana kadar onun yerine seçilmiyor.`,
                      )
                    : tilts && !leans
                      ? say(
                          'Too much hangs on this one for a guess.',
                          'Bir tahmine bırakılmayacak kadar önemli.',
                        )
                      : blank(p, n)
                        ? say(
                            'Nothing they have answered so far bears on this one.',
                            'Şimdiye kadarki cevaplarında buna ışık tutan bir şey yok.',
                          )
                        : say(
                            'Their answers do not say clearly which way.',
                            'Cevapları hangi yolu seçeceğini açıkça söylemiyor.',
                          ),
      next: next(answer, take ? label : mine >= 0 ? ways[mine]!.label : undefined, sure, c.env.app, {
        unknown: !bears && !shut,
        unseen: unseen && free && bears && (sure || leans),
      }),
      seal_id: sealId,
      sealed: short(commitment),
      settled,
      told: { id, title: fork.title, taken: take, alone },
    };
  });
  const { told, ...r } = out;
  if (told)
    c.bus.send(u.id, {
      kind: 'fork',
      id: told.id,
      taken: told.taken,
      ...(told.alone ? { alone: true } : {}),
      client: cl.name,
      short: r.sealed,
    });
  return { ...r, settled: [...r.settled, ...(await heard(c, u, cl))] };
}
const TONIGHT =
  'It is in their next round of the game, and you will hear here if they would have gone another way.';
const next = (
  a: Decided['answer'],
  /** the way to go on with, as far as one is known */ label: string | undefined,
  sure: boolean,
  app: string,
  o: { unknown: boolean; unseen: boolean },
): string =>
  [
    a === 'take'
      ? sure
        ? `Go on with “${label}” if your own rules allow it. Keep it easy to undo, and say in one line what you chose and why. ${TONIGHT}`
        : `They lean this way, and it can be undone. Go on with “${label}” if your own rules allow it, and say in one line that it was not a sure thing, so that they can turn it round. ${TONIGHT}`
      : a === 'your_call'
        ? `This is too small to stop them for, and it can be changed. Go on with ${label ? `“${label}”, your own choice,` : 'the way you think best'} if your own rules allow it. Say in one line what you chose, and that it was your choice and not theirs. ${TONIGHT}`
        : a === 'ask'
          ? 'Ask them: one short question with these ways on. If there is more you have to ask, bring all of it to Forenod first and then put it to them in one message. Do not say which way you expect. Once they have answered, call forenod_report_outcome with this seal_id and what they chose.'
          : 'Leave this one open and go on with what does not depend on it. It is in their next round of the game. To hear their answer later, call forenod_decide again with the same title and options.',
    o.unknown
      ? `Forenod learns them from a short game. Tell them once, if they have not heard of it: ${app}/play`
      : o.unseen
        ? `Tell them once that looking at those takes a minute: ${app}/play?turn=1`
        : '',
  ]
    .filter(Boolean)
    .join(' ');

/** Forks this app brought and they have settled in the game since. Each is told once. */
async function settledFor(t: Tx, u: User, cl: Client): Promise<Settled[]> {
  if (u.settings.pilot) return [];
  const rows = await t.all(
    sql`update questions set data = data || '{"told": true}'::jsonb where id in (select id from questions where user_id = ${u.id} and kind = 'fork' and status = 'answered' and client = ${cl.name} and data->>'via' is null and data->>'told' is null order by answered_at desc limit 8) returning data, answer`,
  );
  return rows.map((q) => {
    const d = q.data as ForkData;
    const way = (o: string): string => d.options[WAYS.indexOf(o)]?.label ?? '';
    return {
      title: d.title,
      they_chose: way(q.answer),
      ...(went(d) ? { you_took: way(went(d)!), same: went(d) === q.answer } : {}),
    };
  });
}
export const settledSince = async (c: Ctx, u: User, cl: Client): Promise<Settled[]> => [
  ...(await c.db.as(u.id, (t) => settledFor(t, u, cl))),
  ...(await heard(c, u, cl)),
];

/** They were asked in the conversation itself, and the agent says which way they went. It opens the envelope. */
export async function chose(
  c: Ctx,
  u: User,
  cl: Client,
  seal_id: string,
  said: string,
): Promise<{ guess: string; p: number; right: boolean } | null> {
  const r = await c.db.as(u.id, async (t) => {
    const s = await t.one(sql`select * from seals where id = ${seal_id} and kind = 'mcp'`);
    const q = s
      ? await t.one(sql`select * from questions where id = ${s.ref} and kind = 'fork' for update`)
      : null;
    if (!s || !q) return null;
    const d = q.data as ForkData;
    const w = said.trim().toLowerCase();
    const i = d.options.findIndex((o, j) => WAYS[j] === w || o.label.toLowerCase() === w);
    if (i < 0) throw new Fail(400, 'no_option', 'Say which of the ways on they chose, in the same words.');
    const answer = q.status === 'answered' ? (q.answer as string) : WAYS[i]!;
    const p = s.payload as SealedPayload;
    if (q.status !== 'answered') {
      const now = iso(c.now());
      const src = { agent: 'mcp', client: cl.name };
      await t.run(
        sql`update questions set status = 'answered', answer = ${answer}, answered_at = ${now}, data = data || ${json({ via: 'agent' })} where id = ${q.id}`,
      );
      await t.run(sql`update seals set opened_at = ${now} where id = ${s.id}`);
      await write(t, c, u.id, [
        { type: 'mcp.outcome', source: src, data: { seal_id: s.id, fork: true, choice: answer } },
        { type: 'prediction.revealed', source: src, data: { seal_id: s.id, salt: s.salt, payload: p } },
      ]);
    }
    return {
      id: q.id as string,
      guess: d.options[WAYS.indexOf(p.guess)]!.label,
      p: p.p,
      right: p.guess === answer,
    };
  });
  if (!r) return null;
  c.bus.send(u.id, { kind: 'fork_settled', id: r.id, hit: u.settings.pilot ? null : r.right });
  return { guess: r.guess, p: Math.round(r.p * 100) / 100, right: r.right };
}
