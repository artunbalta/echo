import { json, sql, type Row, type Tx } from '@forenod/db';
import { WAYS, act, itemOf, nameOf, openBecause, packBecause, why, type Lang } from '@forenod/game';
import { PARAMS } from '@forenod/model';
import { newId, seal, short, type SealedPayload } from '@forenod/record';
import { REVIEW_KINDS, kindName, kindOfFork, type Kind } from '@forenod/taxonomy/reviews.ts';
import { z } from 'zod';
import { Fail, digest, iso, type Ctx } from './env.ts';
import { isPaused } from './agent.ts';
import { write } from './record.ts';
import { knownOf, type ForkData } from './person.ts';
import { planOf } from './plans.ts';
import { track } from './analytics.ts';
import { ahead, bearsOn, clear, forkFrom, plain, reaches, sameWays, tidy, went } from './decide.ts';
import type { Decided, ForkIn, Settled } from './decide.ts';
import type { Client } from './checks.ts';
import type { User } from './account.ts';

/**
 * An echo lent to a team. Whoever has been in a project the longest lets the agents of the people they name ask their echo which way they
 * would go, before the code is written. The echo stays theirs: only they can lend it, they see every question, they narrow it, pause it or
 * end it whenever they like, and it ends when they leave. For its first two weeks it only keeps score. Then it answers, and only where it
 * is sure. The rest goes to them, and to the one who asked it is said that it does not know. Nothing here allows anything: it moves the
 * one point that answers “which would they choose?”.
 */
/** Goes up when what is agreed to changes in meaning. An older yes then holds for what it said, and no echo is lent on it again. */
export const LENDING = 1;
/** What somebody says yes to, word for word. The page shows these lines, and the record keeps a digest of them. */
export const PROMISE: Record<Lang, readonly string[]> = {
  en: [
    'The agents of the people you name may ask which way you would go at a fork in their work. Nobody else’s can.',
    'Unless you say otherwise, it only keeps score for the first two weeks: every question comes to you, nobody is told what it would have said, and its guess stays sealed until you have chosen.',
    'Then it answers, and only when it is sure. It goes by everything it has learnt from you, the game included, and what it says is a guess and never your word.',
    'What it doesn’t know comes to you as a question. So do the first ten it is sure of, and after that about one in five, picked by lot, to see how often it is right. What you choose goes back to whoever asked.',
    'You see every question, who asked it and what was said. You can narrow it, pause it or end it whenever you like, and it ends by itself when you leave the team.',
    'It allows nothing. Nobody’s agent may do more than before because your echo said so.',
    'It is never used to judge you or anybody else: not for reviews of people, pay, promotion or letting somebody go. It isn’t asked about people at all.',
    'It is yours. Only you can lend it, and no admin can do it for you. Your answers teach your own echo and nobody else’s.',
    'On Fridays the team sees how much it was asked and how often it was right. Admins see what it got wrong only if you allow that.',
  ],
  tr: [
    'Adını verdiğin kişilerin ajanları, işlerinde iki yoldan birini seçerken senin hangisini seçeceğini sorabilir. Başkası soramaz.',
    'Sen başka türlü demedikçe ilk iki hafta yalnız puan tutar: her soru sana gelir, ne diyeceği kimseye söylenmez, tahmini sen seçene kadar mühürlü kalır.',
    'Sonra cevap verir, o da yalnız emin olduğunda. Senden öğrendiği her şeye bakar, oyun da dahil. Söylediği bir tahmindir, asla senin sözün değildir.',
    'Bilmediği, sana soru olarak gelir. Emin olduklarının ilk onu, ondan sonra da kurayla seçilen yaklaşık beşte biri sana da gelir ki ne sıklıkta bildiği görülsün. Senin seçtiğin, sorana iletilir.',
    'Her soruyu, kimin sorduğunu ve ne söylendiğini görürsün. İstediğin an daraltır, durdurur ya da bitirirsin. Takımdan ayrılınca kendiliğinden biter.',
    'Hiçbir şeye izin vermez. Yankın öyle dedi diye kimsenin ajanı eskisinden fazlasını yapamaz.',
    'Seni de başkasını da değerlendirmek için asla kullanılmaz: performans, maaş, terfi ya da işten çıkarma için hiç. İnsanlar hakkında soru kabul etmez.',
    'Yankın senindir. Onu yalnız sen ödünç verebilirsin, hiçbir yönetici senin yerine veremez. Cevapların yalnız senin yankına öğretir.',
    'Takım, cuma günleri ne kadar soru sorulduğunu ve yankının ne sıklıkta bildiğini görür. Nerede yanıldığını yöneticiler ancak sen izin verirsen görür.',
  ],
};
const DAY = 86_400_000;
export const LENT = {
  /** for how many days a new loan only keeps score, unless its owner lets it answer sooner */ quiet: 14,
  /** how many of them may lie in front of its owner at once, the answers it is checked on included */ waiting: 20,
  /** how many of the answers it is checked on may be unsettled before it says no more */ unseen: 14,
  /** questions in an hour: from one teammate, and altogether */ each: 20,
  all: 40,
  /** the first of those it is sure of are all put to its owner, and after that one in so many, by lot */ first: 10,
  every: 5,
  /** for how long a question is worth asking, and for how long an answer stands for the same question */ days: 14,
  stands: 30,
} as const;
/** The kinds a loan can be kept to. Letting a whole change in is its owner’s own act, and no fork. */
export const LENT_KINDS: readonly Kind[] = [...REVIEW_KINDS.filter((k) => k !== 'verdict'), 'other'];

export interface Loan {
  id: string;
  org: string;
  user: string;
  handle: string;
  everyone: boolean;
  people: string[];
  /** null: every project, every kind */ projects: string[] | null;
  kinds: string[] | null;
  /** admins may read what it got wrong */ shows: boolean;
  status: 'on' | 'paused' | 'ended';
  made_at: string;
  /** until when it only keeps score, or kept */ quiet_until: string | null;
}
/** It guesses and seals, and says nothing: nobody has seen yet how often it is right. */
export const isQuiet = (x: { quiet_until?: string | Date | null }, now: number): boolean =>
  !!x.quiet_until && now < new Date(x.quiet_until).getTime();
/** When it starts to answer, while that is still ahead. */
const speaksOn = (x: { quiet_until?: string | Date | null }, now: number): string | null =>
  isQuiet(x, now) ? iso(new Date(x.quiet_until!).getTime()) : null;
const asLoan = (r: any): Loan => ({
  id: r.id,
  org: r.org_id,
  user: r.user_id,
  handle: r.handle,
  everyone: r.everyone,
  people: r.people ?? [],
  projects: r.projects ?? null,
  kinds: r.kinds ?? null,
  shows: r.shows,
  status: r.status,
  made_at: iso(new Date(r.made_at).getTime()),
  quiet_until: r.quiet_until ? iso(new Date(r.quiet_until).getTime()) : null,
});

// The name it is asked for by. Plain letters, because it is read out to other people's agents.
const HANDLE = /^[a-z][a-z0-9-]{1,23}$/;
const NOBODYS = new Set(
  'me myself you user owner admin team everyone everybody anyone forenod echo self agent'.split(' '),
);
export const handleOf = (s: string): string => s.trim().replace(/^@/, '').toLowerCase();
export const slug = (s: string | null | undefined): string =>
  (s ?? '')
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[-0-9]+|-+$/g, '')
    .slice(0, 24);
/** Every name somebody could be taken for. */
const namesOf = (m: { name: string | null; email: string | null }): string[] =>
  [slug(m.name), slug(m.name?.split(/\s+/)[0]), slug(m.email?.split('@')[0])].filter((x) => x.length > 1);
const calledBy = (m: Row): string => tidy(m.name || (m.email as string | null)?.split('@')[0] || '', 40);

const Scope = {
  everyone: z.boolean(),
  people: z.array(z.string().max(60)).max(200),
  projects: z.array(z.string().trim().min(1).max(60)).min(1).max(12).nullable(),
  kinds: z
    .array(z.enum(LENT_KINDS as [Kind, ...Kind[]]))
    .min(1)
    .max(LENT_KINDS.length)
    .nullable(),
  shows: z.boolean(),
};
/** Nobody else can be named here as the one who lends: what is not expected is refused, and not passed over. */
export const LendIn = z.strictObject({
  yes: z.literal(true),
  terms: z.literal(LENDING),
  handle: z.string().max(40),
  everyone: Scope.everyone.default(false),
  people: Scope.people.default([]),
  projects: Scope.projects.default(null),
  kinds: Scope.kinds.default(null),
  shows: Scope.shows.default(false),
  /** for the first two weeks it only keeps score */ quiet: z.boolean().default(true),
});
export const LoanIn = z.strictObject({
  paused: z.boolean().optional(),
  everyone: Scope.everyone.optional(),
  people: Scope.people.optional(),
  projects: Scope.projects.optional(),
  kinds: Scope.kinds.optional(),
  shows: Scope.shows.optional(),
  /** true: from now on it only keeps score, for two weeks. false: it answers from now on, which is more than it did */ quiet:
    z.boolean().optional(),
  /** what makes a loan wider needs the same yes again */ yes: z.literal(true).optional(),
  terms: z.literal(LENDING).optional(),
});
type Terms = Pick<Loan, 'everyone' | 'people' | 'projects' | 'kinds' | 'shows'>;
const grew = (a: string[] | null, b: string[] | null): boolean =>
  a !== null && (b === null || b.some((x) => !a.includes(x)));
/** More people, more projects, more kinds, or admins let in where they were not. */
export const wider = (a: Terms, b: Terms): boolean =>
  (b.everyone && !a.everyone) ||
  (!b.everyone && !a.everyone && b.people.some((p) => !a.people.includes(p))) ||
  grew(a.projects, b.projects) ||
  grew(a.kinds, b.kinds) ||
  (b.shows && !a.shows);

interface Member {
  id: string;
  name: string | null;
  email: string | null;
}
const teamOf = async (
  c: Ctx,
  user: string,
): Promise<{ id: string; name: string; others: Member[]; me: Member } | null> => {
  const o = await c.db.one(
    sql`select o.id, o.name from org_members m join orgs o on o.id = m.org_id where m.user_id = ${user}`,
  );
  if (!o) return null;
  const all = await c.db.all<Member>(
    sql`select u.id, u.name, u.email from org_members m join users u on u.id = m.user_id where m.org_id = ${o.id} order by m.joined_at, u.id`,
  );
  return {
    id: o.id,
    name: o.name,
    others: all.filter((x) => x.id !== user),
    me: all.find((x) => x.id === user)!,
  };
};
/** Only somebody of the same team can be named, and somebody has to be. */
function scoped(x: Terms, others: Member[]): Terms {
  const people = x.everyone ? [] : [...new Set(x.people)];
  if (!x.everyone && !people.length)
    throw new Fail(400, 'nobody_named', 'Say whose agents may ask, or let the whole team.');
  if (people.some((p) => !others.some((m) => m.id === p)))
    throw new Fail(400, 'not_in_team', 'An echo is lent to people of your own team.');
  const projects = x.projects && [...new Set(x.projects.map((p) => tidy(p, 60)).filter(Boolean))];
  if (projects && !projects.length) throw new Fail(400, 'invalid', 'A project needs a name.');
  return {
    everyone: x.everyone,
    people,
    projects,
    kinds: x.kinds && LENT_KINDS.filter((k) => x.kinds!.includes(k)),
    shows: x.shows,
  };
}
const loanOf = async (t: Tx, user: string): Promise<Loan | null> => {
  const r = await t.one(sql`select * from loans where user_id = ${user} and status <> 'ended'`);
  return r ? asLoan(r) : null;
};
const yesOf = (l: Lang) => ({
  terms: LENDING,
  text: digest(PROMISE[l].join('\n')),
  lang: l,
});
const wideOf = (x: Terms) => ({
  everyone: x.everyone,
  people: x.people.length,
  projects: x.projects?.length ?? null,
  kinds: x.kinds,
  shows: x.shows,
});
const WEB = { agent: 'web' };

/** Their own yes, on the site and signed in just now. There is no way to say it for anybody else. */
export async function lend(c: Ctx, u: User, x: z.infer<typeof LendIn>, l: Lang): Promise<{ id: string }> {
  const team = await teamOf(c, u.id);
  if (!team) throw new Fail(404, 'no_team', 'You are in no team.');
  if ((await planOf(c.db, c, u.id)).name !== 'team')
    throw new Fail(402, 'team_plan', 'An echo can be lent once the team has a plan.');
  if (u.settings.pilot)
    throw new Fail(409, 'pilot', 'While your sealed study runs, your echo answers nobody.');
  const handle = handleOf(x.handle);
  if (!HANDLE.test(handle) || NOBODYS.has(handle))
    throw new Fail(400, 'bad_handle', 'Two to 24 small letters, digits or dashes, starting with a letter.');
  // nobody's echo goes by the name of somebody else who is there
  if (!namesOf(team.me).includes(handle) && team.others.some((m) => namesOf(m).includes(handle)))
    throw new Fail(409, 'handle_taken', 'Somebody else here goes by that name.');
  const to = scoped(x, team.others);
  const id = newId('loa');
  const now = iso(c.now());
  await c.db.as(u.id, async (t) => {
    if (await loanOf(t, u.id)) throw new Fail(409, 'already_lent', 'It is lent already.');
    const n = await t.run(
      sql`insert into loans (id, org_id, user_id, handle, everyone, people, projects, kinds, shows, terms, made_at, changed_at, quiet_until) values (${id}, ${team.id}, ${u.id}, ${handle}, ${to.everyone}, ${to.people}, ${to.projects}, ${to.kinds}, ${to.shows}, ${LENDING}, ${now}, ${now}, ${x.quiet ? iso(c.now() + LENT.quiet * DAY) : null}) on conflict do nothing`,
    );
    if (!n) throw new Fail(409, 'handle_taken', 'Another echo in this team has that name.');
    await write(t, c, u.id, [
      {
        type: 'consent.granted',
        source: WEB,
        data: { what: 'echo', loan: id, ...yesOf(l), ...wideOf(to), quiet: x.quiet },
      },
    ]);
  });
  return { id };
}
/** Narrower at any time. Wider only with the same yes, and signed in just now. */
export async function changeLoan(
  c: Ctx,
  u: User,
  x: z.infer<typeof LoanIn>,
  o: { fresh: boolean; lang: Lang },
): Promise<void> {
  const team = await teamOf(c, u.id);
  await c.db.as(u.id, async (t) => {
    const a = await loanOf(t, u.id);
    if (!a || !team || a.org !== team.id) throw new Fail(404, 'no_loan', 'You have not lent your echo.');
    const some = x.everyone !== undefined || x.people || x.projects !== undefined || x.kinds !== undefined;
    const b: Terms =
      some || x.shows !== undefined
        ? scoped(
            {
              everyone: x.everyone ?? (x.people ? false : a.everyone),
              // somebody who has left is no longer named
              people: x.people ?? a.people.filter((p) => team.others.some((m) => m.id === p)),
              projects: x.projects === undefined ? a.projects : x.projects,
              kinds: x.kinds === undefined ? a.kinds : x.kinds,
              shows: x.shows ?? a.shows,
            },
            team.others,
          )
        : a;
    const quiet = isQuiet(a, c.now());
    // to speak sooner than was agreed is more than was agreed
    const more = wider(a, b) || (quiet && x.quiet === false);
    const until =
      x.quiet === undefined || x.quiet === quiet
        ? a.quiet_until
        : iso(c.now() + (x.quiet ? LENT.quiet * DAY : 0));
    if (more && !o.fresh) throw new Fail(401, 'sign_in_again', 'Sign in once more to do this.');
    if (more && !(x.yes && x.terms))
      throw new Fail(400, 'yes_needed', 'This lends it wider, so it needs your yes again.');
    const status = x.paused === undefined ? a.status : x.paused ? 'paused' : 'on';
    await t.run(
      sql`update loans set everyone = ${b.everyone}, people = ${b.people}, projects = ${b.projects}, kinds = ${b.kinds}, shows = ${b.shows}, status = ${status}, quiet_until = ${until}, changed_at = ${iso(c.now())} where id = ${a.id}`,
    );
    await write(t, c, u.id, [
      more
        ? {
            type: 'consent.granted',
            source: WEB,
            data: {
              what: 'echo',
              loan: a.id,
              ...yesOf(o.lang),
              ...wideOf(b),
              quiet: x.quiet ?? quiet,
            },
          }
        : {
            type: 'consent.revoked',
            source: WEB,
            data: { what: 'echo', loan: a.id, part: true, status, ...wideOf(b), quiet: x.quiet ?? quiet },
          },
    ]);
  });
}
/** Nothing is answered after this, nothing that was still open is asked, and nobody hears any more from it. */
export async function endLoan(
  c: Ctx,
  user: string,
  reason: 'self' | 'left' | 'removed',
  via = 'web',
): Promise<boolean> {
  return c.db.as(user, async (t) => {
    const r = await t.one(
      sql`update loans set status = 'ended', ended_at = ${iso(c.now())}, changed_at = ${iso(c.now())}, end_reason = ${reason} where user_id = ${user} and status <> 'ended' returning id`,
    );
    if (!r) return false;
    await t.run(
      sql`update game_sessions set pending = null where user_id = ${user} and finished_at is null and pending->>'question' in (select id from questions where user_id = ${user} and kind = 'lent' and status = 'shown')`,
    );
    await t.run(
      sql`update questions set status = 'dropped' where user_id = ${user} and kind = 'lent' and status in ('open', 'shown', 'kept')`,
    );
    await write(t, c, user, [
      { type: 'consent.revoked', source: { agent: via }, data: { what: 'echo', loan: r.id, why: reason } },
    ]);
    return true;
  });
}
/** Somebody is no longer in the team: what they lent ends, and nobody's echo is lent to them by name. */
export async function leftTeam(c: Ctx, org: string, member: string, self: boolean): Promise<void> {
  await endLoan(c, member, self ? 'left' : 'removed');
  await c.db.run(
    sql`update loans set people = array_remove(people, ${member}::text), changed_at = ${iso(c.now())} where org_id = ${org} and ${member}::text = any(people)`,
  );
}

/** The echoes somebody may ask, by the names they are asked for. */
export interface LentTo {
  handle: string;
  name: string;
  projects: string[] | null;
  kinds: string[] | null;
  paused: boolean;
  /** it only keeps score until then */ quiet_until: string | null;
}
const LENT_TO = (user: string) =>
  sql`select l.*, u.name, u.email, u.settings from loans l join org_members a on a.org_id = l.org_id and a.user_id = ${user} join org_members m on m.org_id = l.org_id and m.user_id = l.user_id join users u on u.id = l.user_id where l.status <> 'ended' and l.user_id <> ${user} and (l.everyone or ${user}::text = any(l.people))`;
const rests = (c: Ctx, r: any): boolean =>
  r.status !== 'on' || !!r.settings?.pilot || isPaused(r.settings ?? {}, c.now()) || !!c.env.hold;
export const lentTo = async (c: Ctx, user: string): Promise<LentTo[]> =>
  (await c.db.all(sql`${LENT_TO(user)} order by l.handle`)).map((r) => ({
    handle: r.handle,
    name: calledBy(r),
    projects: r.projects ?? null,
    kinds: r.kinds ?? null,
    paused: rests(c, r),
    quiet_until: speaksOn(r, c.now()),
  }));

// Who may ask, about what
/** A project's name without what people write differently: capitals, accents, dashes. Not by Turkish rules, where “API” would become “apı”. */
const part = (s: string): string =>
  s
    .replace(/\.git$/i, '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
/** “acme/shop” and “shop” are one project, “acme/shop” and “other/shop” are two. */
export function sameProject(a: string, b: string): boolean {
  const [x, y] = [a, b].map((s) => s.split('/').map(part).filter(Boolean)) as [string[], string[]];
  if (!x.length || !y.length) return false;
  return x.length > 1 && y.length > 1 ? x.join('/') === y.join('/') : x.at(-1) === y.at(-1);
}
const ROLE =
  '(?:the|our|a|an|this|that) (?:new |other |junior |senior |lead )*(?:junior|senior|developers?|engineers?|candidates?|interns?|contractors?|employees?|colleagues?|teammates?|designer|manager)';
/**
 * Whether a fork is about a person and not about the work: whom to hire, promote, pay, or let go. “Promote the build”, “fire the event”
 * and “dismiss the toast” are none of these. Read by plain rules, so it can miss one; whoever asks has agreed to the same in the terms.
 */
const PEOPLE = [
  `[Hh]ire (?:him|her|them|someone|somebody|${ROLE}|\\p{Lu}\\p{Ll}+)`,
  `[Ll]ay (?:off (?:him|her|them|people|${ROLE}|\\p{Lu}\\p{Ll}+)|(?:him|her|them) off)`,
  `(?:[Ff]ire|[Dd]ismiss|[Pp]romote|[Dd]emote|[Bb]lame|[Rr]eprimand) (?:him|her|someone|somebody|${ROLE})`,
  '[Pp]romote (?:them|\\p{Lu}\\p{Ll}+) to (?:an? |the )?(?:lead|senior|principal|staff|head|manager|director|team lead)',
  `[Ll]et (?:him|her|them|${ROLE}|\\p{Lu}\\p{Ll}+) go(?= ?[.,;:?!]| ?$)`,
  `[Rr]eview (?:of|for) (?:him|her|someone|${ROLE})`,
  "(?:[Rr]aise|[Cc]ut|[Ll]ower) (?:his|her|their|someone’s|someone's|\\p{Lu}\\p{Ll}+[’']s) (?:pay|salary|bonus)",
  '(?:[Ww]hose fault|[Ww]ho (?:is|was) to blame)',
  '(?:[Ww]eakest|[Bb]est|[Ss]lowest|[Uu]nderperforming) (?:developer|engineer|teammate|colleague|employee)',
  '[İi]şten (?:çıkar|at)\\p{L}*',
  '[İi]şe al(?:alım|malı|sak|ınsın|ır|ıp)?',
  '[Tt]erfi(?: ettir\\p{L}*| ver\\p{L}*| etsin)?',
  '(?:[Mm]aaşı|[Mm]aaşına|[Pp]rimi)(?:nı|ni|nda)? ?(?:\\p{L}+ )?(?:artır|yükselt|düşür|kes|zam)\\p{L}*',
  "\\p{Lu}\\p{Ll}+[’']\\p{L}+ performans\\p{L}*",
  '[Kk]imin suçu',
  '[Ee]n (?:zayıf|kötü|yavaş|iyi) (?:geliştirici|mühendis|yazılımcı|çalışan)\\p{L}*',
].map((p) => new RegExp(`(?:^|[^\\p{L}])(?:${p})(?![\\p{L}-])`, 'u'));
export const aboutPeople = (f: { title: string; text: string; options: { label: string }[] }): boolean =>
  [f.title, f.text, ...f.options.map((o) => o.label)].some((s) => PEOPLE.some((p) => p.test(s)));
/** A reason in a word of the agent's own can end up on its owner's page and in what their agents read. From somebody else's agent only a single plain word gets in. */
const aWord = (w: string): boolean => /^[\p{L}][\p{L}\p{N}_-]{1,23}$/u.test(w);

const list = (xs: string[]): string => xs.map((x) => `“${x}”`).join(', ');
/** What anybody hears who asks for an echo that is not theirs to ask: the same, whether there is one or not. */
const noEcho = async (c: Ctx, user: string, handle: string): Promise<Fail> => {
  const all = (await lentTo(c, user)).map((x) => x.handle);
  return new Fail(
    404,
    'no_echo',
    `No echo called “${tidy(handle, 24)}” is lent to the person you work for. ${all.length ? `Lent to them: ${list(all)}.` : 'None is.'} To ask which way they would go themselves, leave out “as”.`,
  );
};
/** Their own name is no loan: then it is their own echo that answers, as always. */
export const isOwn = async (c: Ctx, user: string, handle: string): Promise<boolean> =>
  !!(await c.db.one(
    sql`select 1 as x from loans where user_id = ${user} and handle = ${handle} and status <> 'ended'`,
  ));

/** What went out of the door, in one letter code: an answer, the owner's own earlier answer, “your own call”, or “wait”. */
type Said = 'take' | 'own' | 'call' | 'wait';
export async function askEcho(c: Ctx, u: User, cl: Client, x: ForkIn, l: Lang): Promise<Decided> {
  const say = (en: string, tr: string): string => (l === 'tr' ? tr : en);
  const handle = handleOf(x.as ?? '');
  const r = HANDLE.test(handle) ? await c.db.one(sql`${LENT_TO(u.id)} and l.handle = ${handle}`) : undefined;
  if (!r) throw await noEcho(c, u.id, handle);
  const loan = asLoan(r);
  if ((await planOf(c.db, c, u.id)).name !== 'team')
    throw new Fail(402, 'team_plan', 'The team has no plan at the moment, so its lent echoes rest.');
  const resting = () =>
    new Fail(
      409,
      'echo_rests',
      `The echo of ${handle} is paused. Ask them yourself, or go on with what does not depend on it. Do not guess for them.`,
    );
  if (rests(c, r)) throw resting();
  const fork = forkFrom(x);
  fork.options = fork.options.map((o) => ({
    ...o,
    for: o.for?.filter(aWord),
    against: o.against?.filter(aWord),
  }));
  const project = x.project ? tidy(x.project, 60) : null;
  if (loan.projects && !project)
    throw new Fail(
      400,
      'echo_project',
      `Say which project this is for. The echo of ${handle} is lent for ${list(loan.projects)}.`,
    );
  if (loan.projects && !loan.projects.some((p) => sameProject(p, project!)))
    throw new Fail(
      403,
      'echo_scope',
      `The echo of ${handle} is lent for ${list(loan.projects)} and not for “${project}”. Ask them yourself.`,
    );
  if (aboutPeople(fork))
    throw new Fail(
      403,
      'about_people',
      'An echo is never asked about people: whom to hire, promote, pay or let go. Its owner lent it on that condition.',
    );
  const kind = kindOfFork(fork);
  if (loan.kinds && !loan.kinds.includes(kind))
    throw new Fail(
      403,
      'echo_scope',
      `The echo of ${handle} is lent for ${list(loan.kinds.map((k) => kindName(k, 'en')))}, and this reads as “${kindName(kind, 'en')}”. Ask them yourself.`,
    );
  const hour = (await c.db.one(
    sql`select count(*)::int as n, count(*) filter (where asker = ${u.id})::int as mine from asks where loan_id = ${loan.id} and at > ${iso(c.now() - 3_600_000)}`,
  ))!;
  if (hour.mine >= LENT.each || hour.n >= LENT.all)
    throw new Fail(429, 'slow_down', 'This echo has been asked enough for this hour.', { retry_after: 900 });

  const n = fork.options.length;
  const labels = fork.options.map((o) => o.label);
  const heavy = x.at_once !== 'nothing' || labels.some(reaches);
  const mine = x.yours ? labels.findIndex((o) => plain(o) === plain(tidy(x.yours!, 90))) : -1;
  const beside = mine >= 0 ? WAYS[mine]! : null;
  const now = iso(c.now());
  const src = { agent: 'mcp', client: cl.name };

  // from here on it is its owner's echo that works, and the database shows nothing but what is theirs
  const out = await c.db.as(loan.user, async (t) => {
    const still = await t.one(sql`select status, quiet_until from loans where id = ${loan.id} for update`);
    if (still?.status !== 'on') throw resting();
    const quiet = isQuiet(still, c.now());
    // asked before, by this teammate or by another: it is never put to its owner twice
    const old = (
      await t.all(
        sql`select * from questions where user_id = ${loan.user} and kind = 'lent' and data->>'loan' = ${loan.id} and lower(data->>'title') = ${fork.title.toLowerCase()} and status <> 'dropped' and created_at > ${iso(c.now() - LENT.stands * DAY)} order by created_at desc limit 8`,
      )
    ).find(
      (q) =>
        sameWays(q.data.options, fork.options) &&
        (q.data.project || project ? sameProject(q.data.project ?? '', project ?? '') : true),
    );
    const was = old?.data as ForkData | undefined;
    const commitment = async (id: string): Promise<string> =>
      (await t.one(sql`select commitment from seals where id = ${id}`))!.commitment;
    const ask = async (
      q: string,
      said: Said,
      o: { again?: boolean; drawn?: boolean; would?: boolean; p?: number } = {},
    ) =>
      t.run(
        sql`insert into asks (id, loan_id, org_id, user_id, asker, client, kind, question, again, ways, said, drawn, would, p, pick, beside, answer, at, settled_at, told_at) values (${newId('ask')}, ${loan.id}, ${loan.org}, ${loan.user}, ${u.id}, ${cl.name}, ${kind}, ${q}, ${!!o.again}, ${n}, ${said}, ${!!o.drawn}, ${o.would ?? null}, ${o.p ?? null}, ${o.again ? (was?.pick ?? null) : pick}, ${beside}, ${old?.answer ?? null}, ${now}, ${old?.answer ? now : null}, ${old?.answer ? now : null}) on conflict (question, asker) do nothing`,
      );
    let pick: string | null = null;
    if (old && was && old.status === 'answered') {
      await ask(old.id, 'own', { again: true, p: was.p });
      await t.run(
        sql`update asks set told_at = coalesce(told_at, ${now}) where question = ${old.id} and asker = ${u.id}`,
      );
      const on = new Intl.DateTimeFormat(l === 'tr' ? 'tr-TR' : 'en-GB', {
        day: 'numeric',
        month: 'long',
        timeZone: u.tz || 'UTC',
      }).format(new Date(old.answered_at));
      return {
        answer: 'take' as const,
        take: was.options[WAYS.indexOf(old.answer)]!.label,
        sure: true,
        why: say(
          `${handle} settled this on ${on}. It is their own answer and not a guess.`,
          `Buna ${on} günü ${handle} kendisi karar verdi. Bu bir tahmin değil, kendi cevabı.`,
        ),
        next: 'Go on with it if your own rules and the person you work for allow it.',
        seal_id: was.seal,
        sealed: short(await commitment(was.seal)),
        told: null,
      };
    }
    const kn = await knownOf(t, loan.user);
    const id = old?.id ?? newId('qst');
    const item = itemOf(id, was ?? fork);
    const a = act(item, kn.est);
    const bears = bearsOn(kn);
    const count = (await t.one(
      sql`select count(*)::int as n, count(*) filter (where (data->>'taken')::boolean)::int as ahead from questions where user_id = ${loan.user} and kind = 'lent' and status in ('open', 'shown') and created_at > ${iso(c.now() - LENT.days * DAY)} and id <> ${id}`,
    ))!;
    const unseen = count.ahead >= LENT.unseen;
    const sure = a.p >= clear(n) + (await ahead(t, loan.user));
    const knows = !heavy && bears && sure;
    // asked again it says what it said: the guess that counts is the one that was sealed
    const take = !quiet && (was ? !heavy && was.taken : knows && !unseen);
    /** it only keeps score: whether it would have answered is sealed with the guess, and told to nobody who asks */
    const would = !was && quiet ? knows : undefined;
    const small = !heavy && !take && x.stakes === 'low';
    const said: Said = take ? 'take' : small ? 'call' : 'wait';
    pick = was?.pick ?? a.option;
    const p = was?.p ?? a.p;
    let sealId = was?.seal;
    let mark: string;
    if (old && was && sealId) {
      mark = await commitment(sealId);
      await ask(id, said, { again: true, p });
      // answered as a draft, and now it would happen at once: then it does go to its owner
      if (was.taken && !take)
        await t.run(sql`update questions set status = 'open' where id = ${id} and status = 'kept'`);
      // one that has lain too long to be put to its owner is put to them anew, or whoever asked would wait for nothing
      if (!take)
        await t.run(
          sql`update questions set status = 'open', created_at = ${now} where id = ${id} and status in ('open', 'shown', 'kept') and created_at <= ${iso(c.now() - LENT.days * DAY)}`,
        );
    } else {
      if (!take && count.n >= LENT.waiting)
        throw new Fail(
          429,
          'echo_full',
          `${handle} has ${count.n} questions waiting, so this one was not added. Ask them yourself, or let the person you work for decide. Do not guess for them.`,
        );
      const before = (await t.one(
        sql`select count(*)::int as n from asks where user_id = ${loan.user} and (said = 'take' or would) and not again`,
      ))!.n as number;
      const drawn =
        !!would ||
        (take && count.n < LENT.waiting && (before < LENT.first || Math.random() < 1 / LENT.every));
      const payload: SealedPayload = {
        seal_id: newId('seal'),
        request: id,
        model: 'game-v2',
        p: a.p,
        guess: a.option,
        recommendation: take ? 'act_and_tell' : 'ask',
        baseline_rule_p: Math.round(1e4 / n) / 1e4,
        options: a.probs,
        ...(a.because ? { why: packBecause(a.because) } : {}),
        // whoever asks has read the project and does not know the person: what they would have picked is what the guess has to beat
        ...(beside ? { beside: { by: 'asking_agent', guess: beside } } : {}),
        ...(would === undefined ? {} : { would }),
        created_at: now,
      };
      const s = seal(payload);
      sealId = payload.seal_id;
      mark = s.commitment;
      await t.run(
        sql`insert into seals (id, user_id, kind, ref, commitment, salt, payload, created_at) values (${sealId}, ${loan.user}, 'lent', ${id}, ${mark}, ${s.salt}, ${json(payload)}, ${now})`,
      );
      const data: ForkData = {
        ...fork,
        project,
        seal: sealId,
        pick: a.option,
        p: a.p,
        taken: take,
        ...(small ? { alone: true, ...(beside ? { own: beside } : {}) } : {}),
        ...(would === undefined ? {} : { would }),
        loan: loan.id,
        by: calledBy(u),
      };
      await t.run(
        sql`insert into questions (id, user_id, kind, data, status, client, created_at) values (${id}, ${loan.user}, 'lent', ${json(data)}, ${take && !drawn ? 'kept' : 'open'}, ${cl.name}, ${now})`,
      );
      await ask(id, said, { drawn, p, ...(would === undefined ? {} : { would }) });
      await write(t, c, loan.user, [
        {
          type: 'mcp.question',
          source: src,
          data: {
            question: id,
            options: n,
            fork: true,
            lent: loan.id,
            taken: take,
            ...(small ? { alone: true } : {}),
          },
        },
        {
          type: 'prediction.sealed',
          source: src,
          data: { seal_id: sealId, request: id, commitment: mark, sealed_by: 'server' },
        },
      ]);
    }
    const label = (was ?? fork).options[WAYS.indexOf(pick)]!.label;
    const because = take ? why(item, pick, kn.est) : null;
    return {
      answer: take ? ('take' as const) : small ? ('your_call' as const) : ('wait' as const),
      ...(take
        ? { take: label, sure: true, ...(r.settings?.hide_p ? {} : { p: Math.round(p * 100) / 100 }) }
        : {}),
      why: take
        ? because
          ? weighed(because, l)
          : say(
              'Several things they chose before lean this way, and no single one carries it.',
              'Önceki seçimlerinin birkaçı bu yana eğiliyor, tek başına hiçbiri belirleyici değil.',
            )
        : heavy
          ? say(
              'This happens at once, and an echo decides nothing that does.',
              'Bu hemen oluyor. Yankı hemen olan bir şeye karar vermez.',
            )
          : quiet || was?.would !== undefined
            ? say(
                `For now the echo of ${handle} only keeps score. It tells nobody which way it would have gone, or whether it was sure.`,
                `${handle} adlı yankı şimdilik yalnız puan tutuyor. Hangisini seçeceğini de emin olup olmadığını da kimseye söylemiyor.`,
              )
            : unseen
              ? say(
                  `${handle} has not looked at its last answers yet, so it gives no more until they do.`,
                  `${handle} son cevaplarına henüz bakmadı. Bakana kadar yenisini vermiyor.`,
                )
              : say(
                  `It is not sure which way ${handle} would go.`,
                  `${handle} hangisini seçerdi, emin değil.`,
                ),
      next: take
        ? `Go on with “${label}” if your own rules and the person you work for allow it. Keep it easy to undo. Say in one line that this is what the echo of ${handle} guessed, and not their word. You will hear here if they would have gone another way.`
        : small
          ? `The question has gone to ${handle}. This is small and can be changed: go on with ${mine >= 0 ? `“${labels[mine]}”, your own choice` : 'the way you think best'}, if your own rules allow it. Say that the choice was yours. Never say or hint that it was theirs.`
          : `The question has gone to ${handle}. Do not say or guess which way they would go. Leave it open and go on with what does not depend on it, or let the person you work for decide: then it is their choice. To hear the answer later, bring the same title, options and “as” again, or call forenod_ask_later with nothing.`,
      seal_id: sealId,
      sealed: short(mark),
      told: old ? null : { id, taken: take },
    };
  });
  const { told, ...v } = out;
  if (told) {
    c.bus.send(loan.user, { kind: 'lent', id: told.id, taken: told.taken });
    // on the record of whoever asked: that their agent asked somebody else's echo, and nothing of what was said
    await c.db.as(u.id, (t) =>
      write(t, c, u.id, [
        { type: 'mcp.question', source: src, data: { options: n, fork: true, asked_echo: loan.id } },
      ]),
    );
    await track(c, 'echo_asked', { user: u.id, props: { kind } });
  }
  return { as: handle, ...v, settled: await heard(c, u, cl) };
}
const isAxis = (k: string): boolean => (PARAMS as readonly string[]).includes(k);
/** What weighed the most, in a word that was on the table already. Nothing about the person beyond that, and never which earlier choice it came from. */
function weighed(b: NonNullable<ReturnType<typeof openBecause>>, l: Lang): string {
  const name = nameOf(b.key, b.up, l, true);
  // a scale has a name at each end; any other word is one that spoke for a way on, or against it
  return b.up || isAxis(b.key)
    ? l === 'tr'
      ? `En çok ağır basan: ${name}.`
      : `What weighed the most: ${name}.`
    : l === 'tr'
      ? `En az ağır basan: ${name}.`
      : `What weighed the least: ${name}.`;
}
/** What the owners of lent echoes have settled since this app last asked. Each is told once, and nothing after a loan has ended or to somebody it is no longer lent to. */
export async function heard(c: Ctx, u: User, cl: Client): Promise<Settled[]> {
  const rows = await c.db.all(
    sql`update asks set told_at = ${iso(c.now())} where id in (select a.id from asks a join loans l on l.id = a.loan_id join org_members m on m.org_id = l.org_id and m.user_id = ${u.id} where a.asker = ${u.id} and a.client = ${cl.name} and a.settled_at is not null and a.told_at is null and a.question is not null and not a.forgotten and l.status <> 'ended' and (l.everyone or ${u.id}::text = any(l.people)) order by a.settled_at desc limit 8) returning question, answer, said, beside, pick, loan_id`,
  );
  if (!rows.length) return [];
  const qs = new Map(
    (
      await c.db.all(
        sql`select q.id, q.data, l.handle from questions q join loans l on l.id = q.data->>'loan' where q.id = any(${rows.map((r) => r.question as string)})`,
      )
    ).map((q) => [q.id as string, q]),
  );
  return rows.flatMap((a) => {
    const q = qs.get(a.question);
    if (!q) return [];
    const way = (o: string): string => (q.data as ForkData).options[WAYS.indexOf(o)]?.label ?? '';
    const gone = a.said === 'take' ? a.pick : a.said === 'call' ? a.beside : null;
    return [
      {
        as: q.handle as string,
        title: (q.data as ForkData).title,
        they_chose: way(a.answer),
        ...(gone ? { you_took: way(gone), same: gone === a.answer } : {}),
      },
    ];
  });
}

// What its owner does with it
/** They have said which way they go, in the game or on the page: the letters go beside the question, and whoever asked is told. */
export const asksSettled = (t: Tx, c: Ctx, question: string, option: string): Promise<number> =>
  t.run(
    sql`update asks set told_at = case when answer is distinct from ${option} then null else told_at end, answer = ${option}, settled_at = coalesce(settled_at, ${iso(c.now())}) where question = ${question}`,
  );
const mineToSettle = async (t: Tx, u: User, id: string): Promise<any> => {
  const q = await t.one(
    sql`select * from questions where id = ${id} and user_id = ${u.id} and kind = 'lent' for update`,
  );
  if (!q) throw new Fail(404, 'no_question');
  if (q.status === 'answered') throw new Fail(409, 'answered', 'You have settled this one already.');
  if (q.status === 'dropped')
    throw new Fail(410, 'echo_over', 'Your echo is no longer lent, so nobody waits for this.');
  return q;
};
/** On the page instead of in the game. The envelope was sealed when it was asked, and opens now. */
export const settleAsk = (
  c: Ctx,
  u: User,
  id: string,
  option: string,
): Promise<{ hit: boolean | null; said: string | null; would: string | null }> =>
  c.db.as(u.id, async (t) => {
    if (u.settings.pilot) throw new Fail(409, 'pilot', 'Your sealed study is still running.');
    const q = await mineToSettle(t, u, id);
    const d = q.data as ForkData;
    const i = WAYS.indexOf(option);
    if (option.length !== 1 || i < 0 || i >= d.options.length) throw new Fail(400, 'no_option');
    const s = (await t.one(sql`select * from seals where id = ${d.seal}`))!;
    const now = iso(c.now());
    const looked = !!s.opened_at;
    const src = { agent: 'web' };
    await write(t, c, u.id, [
      {
        type: 'game.choice',
        source: src,
        // after a look it is no answer to a sealed guess any more, and is not counted as one
        data: {
          ...(looked ? { question: id } : { seal_id: s.id }),
          scene: id,
          choice: option,
          source: 'echo.page',
        },
      },
      ...(looked
        ? []
        : [
            {
              type: 'prediction.revealed' as const,
              source: src,
              data: { seal_id: s.id, salt: s.salt, payload: s.payload },
            },
          ]),
    ]);
    if (!looked) await t.run(sql`update seals set opened_at = ${now} where id = ${s.id}`);
    await t.run(
      sql`update questions set status = 'answered', answer = ${option}, answered_at = ${now} where id = ${id}`,
    );
    await t.run(
      sql`update game_sessions set pending = null where user_id = ${u.id} and finished_at is null and pending->>'question' = ${id}`,
    );
    await asksSettled(t, c, id, option);
    const gone = went(d);
    return {
      hit: d.taken || d.would ? d.pick === option : null,
      said: gone ? d.options[WAYS.indexOf(gone)]!.label : null,
      would: d.would ? d.options[WAYS.indexOf(d.pick)]!.label : null,
    };
  });
/** To see what was said without choosing first. It can still be corrected, but it no longer counts as a check on the echo. */
export const lookAt = (c: Ctx, u: User, id: string): Promise<{ said: string; p: number | null }> =>
  c.db.as(u.id, async (t) => {
    if (u.settings.pilot) throw new Fail(409, 'pilot', 'Your sealed study is still running.');
    const q = await mineToSettle(t, u, id);
    const d = q.data as ForkData;
    if (!d.taken)
      throw new Fail(
        409,
        'nothing_said',
        d.would === undefined ? 'It said that it does not know.' : 'It only kept score, so it said nothing.',
      );
    const now = iso(c.now());
    const s = (await t.one(sql`select * from seals where id = ${d.seal}`))!;
    if (!s.opened_at) {
      await t.run(sql`update seals set opened_at = ${now} where id = ${s.id}`);
      await write(t, c, u.id, [
        {
          type: 'prediction.revealed',
          source: { agent: 'web' },
          data: { seal_id: s.id, salt: s.salt, payload: s.payload },
        },
      ]);
    }
    await t.run(
      sql`update asks set looked_at = coalesce(looked_at, ${now}) where question = ${id} and not again`,
    );
    await t.run(sql`update questions set status = 'kept' where id = ${id}`);
    await t.run(
      sql`update game_sessions set pending = null where user_id = ${u.id} and finished_at is null and pending->>'question' = ${id}`,
    );
    return {
      said: d.options[WAYS.indexOf(d.pick)]!.label,
      p: u.settings.hide_p ? null : Math.round(d.p * 100) / 100,
    };
  });

export interface AskedOf {
  id: string;
  title: string | null;
  text: string | null;
  ways: { id: string; label: string }[];
  project: string | null;
  kind: string;
  by: string | null;
  client: string | null;
  at: string;
  /** waits: its owner has to choose. answered: it was sure. call: it did not know, and it was small. own: it passed on what they had said before. */
  state: 'waits' | 'answered' | 'call' | 'own';
  /** what it said, once they have chosen or have looked */ said: string | null;
  /** it only kept score then */ quiet: boolean;
  /** what it would have said, if it was sure, once they have chosen */ would: string | null;
  you: string | null;
  /** still to be chosen on */ open: boolean;
  looked: boolean;
  forgotten: boolean;
}
export interface MyEcho {
  terms: { v: number; lines: readonly string[] };
  team: { id: string; name: string; paid: boolean } | null;
  /** whose agents it could be lent to */ others: { id: string; name: string }[];
  kinds: { id: string; name: string }[];
  /** what it has been asked about, to choose from */ projects: string[];
  suggestion: string;
  loan:
    | (Omit<Loan, 'org' | 'user'> & { rests: boolean; /** it only keeps score for now */ quiet: boolean })
    | null;
  asked: AskedOf[];
  waiting: number;
}
/** Everything about their echo at work, for nobody but them: every question, who asked, and what was said. */
export async function myEcho(c: Ctx, u: User, l: Lang): Promise<MyEcho> {
  const team = await teamOf(c, u.id);
  const paid = (await planOf(c.db, c, u.id)).name === 'team';
  const { loan, rows } = await c.db.as(u.id, async (t) => ({
    loan: await loanOf(t, u.id),
    rows: await t.all(
      sql`select a.*, q.data, q.status, q.created_at as made from asks a left join questions q on q.id = a.question where a.user_id = ${u.id} order by a.at desc limit 200`,
    ),
  }));
  // names as they are today, and somebody who has deleted their account has none any more
  const names = new Map(
    (
      await c.db.all(
        sql`select id, name, email from users where id = any(${[...new Set(rows.map((r) => r.asker as string | null).filter((x): x is string => !!x))]})`,
      )
    ).map((m) => [m.id as string, calledBy(m)]),
  );
  const blind = !!u.settings.pilot;
  const asked: AskedOf[] = rows.map((a) => {
    const d = a.data as ForkData | null;
    const way = (o: string | null): string | null =>
      o && d ? (d.options[WAYS.indexOf(o)]?.label ?? null) : null;
    const done = a.status === 'answered' || a.status === 'dropped' || !!a.looked_at || a.said === 'own';
    const out =
      a.said === 'take' ? a.pick : a.said === 'call' ? a.beside : a.said === 'own' ? a.answer : null;
    return {
      id: a.question ?? a.id,
      title: d?.title ?? null,
      text: d?.text ?? null,
      ways: d?.options.map((o, i) => ({ id: WAYS[i]!, label: o.label })) ?? [],
      project: d?.project ?? null,
      kind: kindName(a.kind, l),
      by: a.asker ? (names.get(a.asker) ?? null) : null,
      client: a.client ?? null,
      at: iso(new Date(a.at).getTime()),
      state: a.said === 'take' ? 'answered' : a.said === 'wait' ? 'waits' : a.said,
      said: done && !blind ? way(out) : null,
      quiet: a.would !== null,
      would: a.would && a.status === 'answered' && !blind ? way(a.pick) : null,
      you: a.status === 'answered' ? way(a.answer) : null,
      open: ['open', 'shown', 'kept'].includes(a.status) && !a.again,
      looked: !!a.looked_at,
      forgotten: a.forgotten,
    };
  });
  const { org: _o, user: _u, ...mine } = loan ?? ({} as Loan);
  return {
    terms: { v: LENDING, lines: PROMISE[l] },
    team: team && { id: team.id, name: team.name, paid },
    others: team?.others.map((m) => ({ id: m.id, name: calledBy(m) })) ?? [],
    kinds: LENT_KINDS.map((k) => ({ id: k, name: kindName(k, l) })),
    projects: [...new Set(asked.map((a) => a.project).filter((p): p is string => !!p))].slice(0, 20),
    suggestion: team ? (namesOf(team.me)[1] ?? namesOf(team.me)[0] ?? '') : '',
    loan:
      loan && team && loan.org === team.id
        ? {
            ...mine,
            rests: rests(c, { status: loan.status, settings: u.settings }),
            quiet: isQuiet(loan, c.now()),
          }
        : null,
    asked,
    waiting: rows.filter((a) => !a.again && (a.status === 'open' || a.status === 'shown')).length,
  };
}
/** Who lends their echo in this team, for everybody in it: that they do, and to how many. What it is asked is theirs. */
export const lendersOf = async (
  c: Ctx,
  org: string,
): Promise<
  {
    user: string;
    handle: string;
    name: string;
    everyone: boolean;
    people: number;
    paused: boolean;
    quiet_until: string | null;
  }[]
> =>
  (
    await c.db.all(
      sql`select l.*, u.name, u.email, u.settings from loans l join users u on u.id = l.user_id join org_members m on m.org_id = l.org_id and m.user_id = l.user_id where l.org_id = ${org} and l.status <> 'ended' order by l.made_at`,
    )
  ).map((r) => ({
    user: r.user_id,
    handle: r.handle,
    name: calledBy(r),
    everyone: r.everyone,
    people: r.people.length,
    paused: rests(c, r),
    quiet_until: speaksOn(r, c.now()),
  }));
