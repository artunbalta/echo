import { json, sql } from '@forenod/db';
import { newId, randomBytes } from '@forenod/record';
import { post, type Lang, type Mail } from './email.ts';
import { Fail, digest, iso, type Ctx } from './env.ts';
import { FOUNDING_SEATS } from './plans.ts';

/*
 * Letting people in by turns. With FORENOD_INVITE_ONLY=1 a new account needs a code, and codes go to the next
 * people on the list, 50, then 200, then 500. Whoever already has an account never meets any of this, and
 * anybody can play the game. On somebody's own computer the doors are always open.
 */
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so no words
const fresh = (): string => [...randomBytes(8)].map((x) => LETTERS[x % LETTERS.length]).join('');
/** What somebody typed, as it is kept; null when it cannot be one of ours. */
export const codeOf = (s?: string | null): string | null => {
  const k = (s ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  return k.length === 8 && [...k].every((x) => LETTERS.includes(x)) ? k : null;
};
export const spaced = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;
const heldBy = (c: Ctx, email: string): string => digest(`${c.secret}:${email}`);
/** A team invited this address, or has taken its domain. */
const asked = (c: Ctx, email: string) =>
  c.db.one(
    sql`select 1 as x from org_invites where email = ${email} and used_at is null and expires_at > ${iso(c.now())} union all select 1 from orgs where domain = ${email.split('@')[1] ?? ''} limit 1`,
  );

/** Is this code still good? For the page that a letter opens. */
export const codeIsGood = async (c: Ctx, code?: string | null): Promise<boolean> => {
  const k = codeOf(code);
  return !!k && !!(await c.db.one(sql`select 1 as x from codes where code = ${k} and used_at is null`));
};

/**
 * May this address have a sign-in link? An account always may. A new one may with a code, with a turn that has
 * come, or when a team has asked for it. The code is tied to the address here and used up only when the account is made.
 */
export async function mayCome(c: Ctx, address: string, code?: string | null): Promise<boolean> {
  const email = address.trim().toLowerCase();
  if (await c.db.one(sql`select 1 as x from users where email = ${email}`)) return true;
  if (code) {
    const n = await c.db.run(
      sql`update codes set held = ${heldBy(c, email)} where code = ${codeOf(code) ?? ''} and used_at is null`,
    );
    if (!n && c.env.inviteOnly)
      throw new Fail(404, 'code_used', 'This code has been used, or isn’t one of ours.');
    return true;
  }
  if (!c.env.inviteOnly) return true;
  const turn = await c.db.one(
    sql`select 1 as x from codes where used_at is null and (held = ${heldBy(c, email)} or place = (select position from waitlist where email = ${email})) limit 1`,
  );
  return !!turn || !!(await asked(c, email));
}

/** Makes a new account, and uses up the code it came with. Two people with one code: the second is told it has been used. */
export async function admit<T extends { user: { id: string } }>(
  c: Ctx,
  who: { email: string; code?: string | null },
  make: () => Promise<T>,
): Promise<T> {
  const email = who.email.trim().toLowerCase();
  const held = heldBy(c, email);
  const typed = codeOf(who.code) ?? '';
  const mine = await c.db.one(
    sql`update codes set used_at = ${iso(c.now())} where code = (select code from codes where used_at is null and (code = ${typed} or held = ${held} or place = (select position from waitlist where email = ${email})) order by (code = ${typed}) desc, (held = ${held}) desc nulls last, cohort desc limit 1 for update skip locked) returning code, cohort`,
  );
  if (!mine && c.env.inviteOnly && !(await asked(c, email)))
    throw new Fail(
      403,
      who.code ? 'code_used' : 'no_code',
      who.code
        ? 'This code has been used, or isn’t one of ours.'
        : 'New accounts open a few at a time. This address isn’t in yet.',
    );
  if (!mine) return make();
  try {
    const r = await make();
    await c.db.run(sql`update codes set used_by = ${r.user.id}, held = null where code = ${mine.code}`);
    await c.db.run(sql`update users set cohort = ${mine.cohort} where id = ${r.user.id}`);
    return r;
  } catch (e) {
    await c.db.run(sql`update codes set used_at = null where code = ${mine.code}`);
    throw e;
  }
}

/** The next people on the list, in order, get a code each. Whoever has an account already is passed over. */
export async function nextTurn(
  c: Ctx,
  n: number,
  by = 'us',
): Promise<{ cohort: number; made: number; waiting: number }> {
  const out = await c.db.tx(async (t) => {
    const next = await t.all(
      sql`select w.position from waitlist w where not exists (select 1 from codes k where k.place = w.position) and not exists (select 1 from users u where u.email = w.email) order by w.position limit ${n} for update of w skip locked`,
    );
    if (!next.length) return { cohort: 0, made: 0 };
    const cohort = (await t.one(sql`select coalesce(max(cohort), 0)::int + 1 as n from codes`))!.n as number;
    for (const w of next)
      await t.run(
        sql`insert into codes (code, cohort, place, made_at) values (${fresh()}, ${cohort}, ${w.position}, ${iso(c.now())})`,
      );
    await t.run(
      sql`insert into admin_log (id, at, actor, action, target, data) values (${newId('log')}, ${iso(c.now())}, ${by}, 'turn.opened', ${String(cohort)}, ${json({ n: next.length })})`,
    );
    return { cohort, made: next.length };
  });
  return { ...out, waiting: await waiting(c) };
}
/** Codes without an address, to give to somebody by hand. They are group 0 in the numbers. */
export async function byHand(c: Ctx, n: number, by = 'us'): Promise<string[]> {
  const codes = Array.from({ length: n }, fresh);
  for (const k of codes)
    await c.db.run(sql`insert into codes (code, cohort, made_at) values (${k}, 0, ${iso(c.now())})`);
  await c.db.run(
    sql`insert into admin_log (id, at, actor, action, target, data) values (${newId('log')}, ${iso(c.now())}, ${by}, 'turn.by_hand', '0', ${json({ n })})`,
  );
  return codes;
}
export const waiting = async (c: Ctx): Promise<number> =>
  (await c.db.one(
    sql`select count(*)::int as n from waitlist w where not exists (select 1 from codes k where k.place = w.position) and not exists (select 1 from users u where u.email = w.email)`,
  ))!.n;

const turnLetter = (c: Ctx, k: { code: string; position: number; email: string; lang: Lang }): Mail => {
  const url = `${c.env.app}/signin?code=${spaced(k.code)}`;
  const first = k.position <= FOUNDING_SEATS;
  return k.lang === 'tr'
    ? {
        kind: 'invite',
        to: k.email,
        subject: 'Sıra sende',
        lines: [
          'Bu adresi Forenod listesine yazmıştın. Yerin artık açık.',
          first
            ? `Ajanını bağlamak ücretsiz. Listede ${k.position}. sıradasın; istersen Pro sana ayda 15 yerine 9 dolar, kaldığın sürece.`
            : 'Ajanını bağlamak ücretsiz.',
          { link: 'İçeri gel', url },
          { small: `Kodun ${spaced(k.code)}. Tek bir hesap açar. Vazgeçtiysen bir şey yapmana gerek yok.` },
        ],
      }
    : {
        kind: 'invite',
        to: k.email,
        subject: 'It’s your turn',
        lines: [
          'You put this address on the list for Forenod. Your place is open now.',
          first
            ? `Connecting your agent is free. You are number ${k.position} on the list, so Pro, if you want it, is $9 a month for you instead of $15, for as long as you stay.`
            : 'Connecting your agent is free.',
          { link: 'Come in', url },
          {
            small: `Your code is ${spaced(k.code)}. It makes one account. If you have changed your mind, there is nothing to do.`,
          },
        ],
      };
};
/** Writes the letters that are still to be written, a few at a time. What could not be sent is tried again by the clock, three times. */
export async function sendTurns(c: Ctx, max = 40): Promise<number> {
  let sent = 0;
  const todo = await c.db.all(
    sql`select k.code, w.position, w.email, w.lang from codes k join waitlist w on w.position = k.place where k.sent_at is null and k.used_at is null and k.tries < 3 order by k.place limit ${max}`,
  );
  for (const k of todo) {
    // two clocks can run at once: whoever marks the line first writes the letter
    if (
      !(await c.db.run(
        sql`update codes set sent_at = ${iso(c.now())}, tries = tries + 1 where code = ${k.code} and sent_at is null`,
      ))
    )
      continue;
    const r = await post(c, turnLetter(c, k as any));
    if (c.env.resend && !r.sent) await c.db.run(sql`update codes set sent_at = null where code = ${k.code}`);
    else sent++;
    if (c.env.resend) await new Promise((ok) => setTimeout(ok, 600)); // Resend takes two letters a second
  }
  return sent;
}

/**
 * Somebody without an account asked to come in before their turn. They are told by letter and not on the page,
 * because the page would then tell anybody which addresses have an account.
 */
export async function notYet(c: Ctx, o: { email: string; lang: Lang }): Promise<{ sent: boolean }> {
  const email = o.email.trim().toLowerCase();
  const w = await c.db.one(sql`select position from waitlist where email = ${email}`);
  const play = `${c.env.app}/play`;
  const r = await post(
    c,
    o.lang === 'tr'
      ? {
          kind: 'notyet',
          to: email,
          subject: 'Henüz değil',
          lines: [
            `Biri, büyük ihtimalle sen, bu adresle Forenod’a girmek istedi. Yeni hesaplar azar azar açılıyor; bu adresinki henüz açılmadı.`,
            w
              ? `Listede ${w.position}. sıradasın. Sıran gelince yazacağız.`
              : 'Listede de değilsin. Adresini bırakırsan sıran gelince yazarız.',
            w
              ? { link: 'O zamana kadar oyna', url: play }
              : { link: 'Yerimi ayır', url: `${c.env.app}/#founding` },
            { small: 'Bunu sen istemediysen bir şey yapmana gerek yok.' },
          ],
        }
      : {
          kind: 'notyet',
          to: email,
          subject: 'Not yet',
          lines: [
            'Somebody, most likely you, asked to come in to Forenod with this address. New accounts open a few at a time, and this one isn’t open yet.',
            w
              ? `You are number ${w.position} on the list. We’ll write when it’s your turn.`
              : 'You aren’t on the list either. Leave your address and we’ll write when it’s your turn.',
            w
              ? { link: 'Play in the meantime', url: play }
              : { link: 'Keep my place', url: `${c.env.app}/#founding` },
            { small: 'If that wasn’t you, there is nothing to do.' },
          ],
        },
  );
  return { sent: r.sent };
}

export interface Group {
  /** 0: given by hand. null: came in while the doors were open */ cohort: number | null;
  at: string | null;
  made: number;
  sent: number;
  came: number;
  people: number;
  active: number;
  paying: number;
}
/** Who started properly: twenty sealed guesses within seven days of signing up (spec 19.2). */
export const ACTIVE = sql`(select d.user_id from decisions d join users x on x.id = d.user_id where d.seal_id is not null and not d.rehearsal and d.at < x.joined_at + interval '7 days' group by d.user_id having count(*) >= 20)`;
export const PAYING = sql`(select p.owner from plans p where p.plan <> 'free' and p.status in ('active', 'trialing', 'past_due') union select m.user_id from org_members m join plans p on p.owner = m.org_id where p.plan <> 'free' and p.status in ('active', 'trialing', 'past_due'))`;
/** Every group let in so far: how many came, started and pay. */
export async function groups(c: Ctx): Promise<Group[]> {
  const made = await c.db.all(
    sql`select cohort, min(made_at) as at, count(*)::int as made, count(sent_at)::int as sent, count(used_at)::int as came from codes group by cohort order by cohort`,
  );
  const people = await c.db.all(
    sql`select u.cohort, count(*)::int as people, count(*) filter (where u.id in ${ACTIVE})::int as active, count(*) filter (where u.id in ${PAYING})::int as paying from users u where not u.anonymous group by u.cohort`,
  );
  const none = { people: 0, active: 0, paying: 0 };
  const of = (k: number | null) => {
    const p = people.find((x) => x.cohort === k);
    return p ? { people: p.people as number, active: p.active as number, paying: p.paying as number } : none;
  };
  const open = of(null);
  return [
    ...made.map((m) => ({
      cohort: m.cohort as number,
      at: new Date(m.at).toISOString(),
      made: m.made as number,
      sent: m.sent as number,
      came: m.came as number,
      ...of(m.cohort),
    })),
    ...(open.people ? [{ cohort: null, at: null, made: 0, sent: 0, came: open.people, ...open }] : []),
  ];
}
