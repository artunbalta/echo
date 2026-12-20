import { json, sql } from '@forenod/db';
import { metrics, scored } from '@forenod/model';
import { newId } from '@forenod/record';
import { isKnownType } from '@forenod/taxonomy';
import { z } from 'zod';
import { Fail, digest, iso, token, type Ctx } from './env.ts';
import { post } from './email.ts';
import { planOf, sizeNow } from './plans.ts';
import { MOST, UNPAID, fits } from './prices.ts';
import { decisionsOf } from './person.ts';
import { leftTeam, lendersOf, lentTo } from './lend.ts';
import type { User } from './account.ts';
export const PolicyIn = z.object({
  types: z.array(z.string().refine(isKnownType)).max(80).optional(),
  never: z.array(z.string().refine(isKnownType)).max(80).optional(),
  shadowOnly: z.boolean().optional(),
  noQuiet: z.boolean().optional(),
});
const seat = async (c: Ctx, u: User, admin = false): Promise<{ org: string; role: string }> => {
  const m = await c.db.one(sql`select org_id, role from org_members where user_id = ${u.id}`);
  if (!m) throw new Fail(404, 'no_team');
  if (admin && m.role !== 'admin') throw new Fail(403, 'admin_only', 'Only an admin can do this.');
  return { org: m.org_id, role: m.role };
};
const log = (c: Ctx, u: User, action: string, target: string, data: unknown = {}) =>
  c.db.run(
    sql`insert into admin_log (id, at, actor, action, target, data) values (${newId('log')}, ${iso(c.now())}, ${u.id}, ${action}, ${target}, ${json(data)})`,
  );
export async function createTeam(c: Ctx, u: User, name: string, domain?: string): Promise<{ id: string }> {
  if (u.anonymous) throw new Fail(401, 'sign_in');
  if (await c.db.one(sql`select 1 as x from org_members where user_id = ${u.id}`))
    throw new Fail(409, 'in_team', 'You are already in a team.');
  const id = newId('org');
  const d = domain?.toLowerCase();
  const own =
    d &&
    u.email?.endsWith('@' + d) &&
    !/^(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|proton|protonmail|gmx|aol|yandex)\./.test(d)
      ? d
      : null;
  await c.db.tx(async (t) => {
    await t.run(
      sql`insert into orgs (id, name, owner, domain) values (${id}, ${name.trim().slice(0, 60)}, ${u.id}, ${own})`,
    );
    await t.run(sql`insert into org_members (org_id, user_id, role) values (${id}, ${u.id}, 'admin')`);
  });
  await log(c, u, 'team.created', id);
  return { id };
}
export async function invite(
  c: Ctx,
  u: User,
  emails: string[],
  role: 'member' | 'admin' = 'member',
): Promise<{ sent: number; over: number; links?: string[] }> {
  const s = await seat(c, u, true);
  const o = (await c.db.one(sql`select name from orgs where id = ${s.org}`))!;
  const size = await sizeNow(c.db, c, s.org);
  const all =
    emails.length +
    (await c.db.one(
      sql`select (select count(*)::int from org_members where org_id = ${s.org}) + (select count(*)::int from org_invites where org_id = ${s.org} and used_at is null and expires_at > ${iso(c.now())}) as n`,
    ))!.n;
  room(all, size);
  const links: string[] = [];
  for (const e of emails) {
    const t = token('finv');
    await c.db.run(
      sql`insert into org_invites (hash, org_id, email, role, expires_at) values (${digest(t)}, ${s.org}, ${e.toLowerCase()}, ${role}, ${iso(c.now() + 14 * 86_400_000)})`,
    );
    const url = `${c.env.app}/team/join?t=${t}`;
    const r = await post(c, {
      kind: 'invite',
      to: e,
      subject: `${o.name} on Forenod`,
      lines: [
        `${u.name ?? u.email} invited you to ${o.name} on Forenod.`,
        'Your record stays yours. Admins see team totals and which actions were handed over, not your decisions.',
        { link: 'Join the team', url },
      ],
    });
    if (!r.sent && c.env.local) links.push(url);
  }
  await log(c, u, 'team.invited', s.org, { n: emails.length, role });
  return {
    sent: emails.length,
    /** by how many the team is over its size once all of them are in: said, and nobody is turned away for it */
    over: size ? Math.max(0, all - size) : 0,
    ...(links.length ? { links } : {}),
  };
}
/** A team that pays may grow out of its size, and is told so. What stops anybody is only having no plan at all, or being more than we sell to. */
function room(people: number, size: number | null): void {
  if (size && people > MOST)
    throw new Fail(402, 'team_full', `A team is up to ${MOST} people here. For more, write to us.`);
  if (!size && people > UNPAID)
    throw new Fail(
      402,
      'seats',
      `Without a plan a team is up to ${UNPAID} people. Whoever runs it can take a size on the billing page.`,
    );
}
export const peekInvite = async (c: Ctx, t: string) =>
  (await c.db.one(
    sql`select o.name, i.email, i.role from org_invites i join orgs o on o.id = i.org_id where i.hash = ${digest(t)} and i.used_at is null and i.expires_at > ${iso(c.now())}`,
  )) ?? null;
export async function joinTeam(c: Ctx, u: User, t?: string): Promise<{ name: string }> {
  if (u.anonymous) throw new Fail(401, 'sign_in');
  if (await c.db.one(sql`select 1 as x from org_members where user_id = ${u.id}`))
    throw new Fail(409, 'in_team', 'You are already in a team.');
  const now = await c.db.tx(async (x) => {
    const i = t
      ? await x.one(
          sql`update org_invites set used_at = ${iso(c.now())} where hash = ${digest(t)} and used_at is null and expires_at > ${iso(c.now())} returning org_id, role`,
        )
      : undefined;
    const org =
      i?.org_id ??
      (u.email ? (await x.one(sql`select id from orgs where domain = ${u.email.split('@')[1]!}`))?.id : null);
    if (!org) throw new Fail(410, 'invite_gone', 'This invitation has been used or is too old.');
    // one at a time, so that of two who come at the same moment each is counted
    const { name } = (await x.one(sql`select name from orgs where id = ${org} for update`))!;
    const before = (await x.one(sql`select count(*)::int as n from org_members where org_id = ${org}`))!.n;
    const [people, size]: [number, number | null] = [before + 1, await sizeNow(x, c, org)];
    room(people, size);
    await x.run(
      sql`insert into org_members (org_id, user_id, role) values (${org}, ${u.id}, ${i?.role ?? 'member'})`,
    );
    return { org: org as string, name: name as string, people, size };
  });
  if (now.size && (now.people === now.size || now.people === now.size + 1))
    await grown(c, u, { ...now, size: now.size });
  return { name: now.name };
}
/**
 * A letter to whoever runs the team, whichever way somebody came in: that it is full, so that they know before the next one is one too many, and
 * once more when that one is there. Coming and going at the edge of it is told once a day.
 */
async function grown(
  c: Ctx,
  u: User,
  o: { org: string; name: string; people: number; size: number },
): Promise<void> {
  const full = o.people === o.size;
  const next = fits(o.people + 1);
  const who = u.name ?? u.email;
  const to = await c.db.all(
    sql`select u.email, u.lang from org_members m join users u on u.id = m.user_id where m.org_id = ${o.org} and m.role = 'admin' and m.user_id <> ${u.id} and u.email is not null`,
  );
  for (const a of to) {
    const tr = a.lang === 'tr';
    const t = (en: string, turkish: string): string => (tr ? turkish : en);
    const month = next && (next.amount / 100).toLocaleString(tr ? 'tr-TR' : 'en-US');
    const subject = full
      ? t(`${o.name} is full: ${o.size} people`, `${o.name} doldu: ${o.size} kişi`)
      : t(`${o.name} is one over its size of ${o.size}`, `${o.name}, ${o.size} kişilik büyüklüğünü aştı`);
    const told = await c.db.one(
      sql`select 1 as x from outbox where kind = 'team' and recipient = ${a.email} and subject = ${subject} and created_at > ${iso(c.now() - 86_400_000)}`,
    );
    if (told) continue;
    await post(c, {
      kind: 'team',
      to: a.email,
      subject,
      lines: [
        t(
          `${who} joined ${o.name}. You are ${o.people} now, and your size is for up to ${o.size}.`,
          `${who}, ${o.name} takımına katıldı. Şimdi ${o.people} kişisiniz, büyüklüğünüz ${o.size} kişiye kadar.`,
        ),
        ...(full && next
          ? [t('Whoever comes next is one too many.', 'Bundan sonra gelen bir kişi fazla olacak.')]
          : []),
        next
          ? t(
              `Nobody is cut off, and nothing changes by itself. The next size is for up to ${next.size} people, $${month} a month.`,
              `Kimse dışarıda kalmaz, hiçbir şey kendiliğinden değişmez. Sonraki büyüklük ${next.size} kişiye kadar, ayda ${month} $.`,
            )
          : t(
              `A team is up to ${MOST} people here, so nobody else can join. For more, write to us.`,
              `Burada bir takım en çok ${MOST} kişidir, o yüzden başkası katılamaz. Daha fazlası için bize yaz.`,
            ),
        ...(next ? [{ link: t('Take your size', 'Büyüklüğünü seç'), url: `${c.env.app}/app/billing` }] : []),
      ],
    });
  }
}
export async function setPolicy(c: Ctx, u: User, p: z.infer<typeof PolicyIn>): Promise<void> {
  const s = await seat(c, u, true);
  await c.db.run(sql`update orgs set policy = ${json(p)} where id = ${s.org}`);
  await log(c, u, 'policy.changed', s.org, p);
  for (const m of await c.db.all(sql`select user_id from org_members where org_id = ${s.org}`))
    c.bus.send(m.user_id, { kind: 'plan', name: 'team' });
}
export async function removeMember(c: Ctx, u: User, member: string): Promise<void> {
  const s = await seat(c, u, member !== u.id);
  const o = (await c.db.one(sql`select owner from orgs where id = ${s.org}`))!;
  if (member === o.owner) throw new Fail(409, 'owner', 'The owner stays. Hand the team over first.');
  if (!(await c.db.run(sql`delete from org_members where org_id = ${s.org} and user_id = ${member}`)))
    throw new Fail(404, 'no_member');
  await leftTeam(c, s.org, member, member === u.id);
  await log(c, u, 'member.removed', member);
}
/** Makes somebody an admin or a member again, or hands the whole team over. Only the owner can hand it over. */
export async function setRole(
  c: Ctx,
  u: User,
  member: string,
  to: { role?: 'member' | 'admin'; owner?: true },
): Promise<void> {
  const s = await seat(c, u, true);
  const o = (await c.db.one(sql`select owner from orgs where id = ${s.org}`))!;
  if (!(await c.db.one(sql`select 1 as x from org_members where org_id = ${s.org} and user_id = ${member}`)))
    throw new Fail(404, 'no_member');
  if (to.owner) {
    if (o.owner !== u.id) throw new Fail(403, 'owner_only', 'Only the owner can hand the team over.');
    await c.db.tx(async (t) => {
      await t.run(sql`update orgs set owner = ${member} where id = ${s.org}`);
      await t.run(sql`update org_members set role = 'admin' where org_id = ${s.org} and user_id = ${member}`);
    });
    return log(c, u, 'owner.changed', member).then(() => undefined);
  }
  if (!to.role) return;
  if (member === o.owner) throw new Fail(409, 'owner', 'The owner stays. Hand the team over first.');
  await c.db.run(
    sql`update org_members set role = ${to.role} where org_id = ${s.org} and user_id = ${member}`,
  );
  await log(c, u, to.role === 'admin' ? 'role.admin' : 'role.member', member);
}
/** Somebody is deleting their account and has a team with other people in it: the team goes to the next admin, or to whoever has been there longest. What was paid for stays to the end of the period; whoever paid takes their card with them. */
export async function passOn(c: Ctx, user: string): Promise<void> {
  for (const o of await c.db.all(sql`select id, name from orgs where owner = ${user}`)) {
    const next = await c.db.one(
      sql`select m.user_id, u.email, u.lang from org_members m join users u on u.id = m.user_id where m.org_id = ${o.id} and m.user_id <> ${user} order by (m.role = 'admin') desc, m.joined_at limit 1`,
    );
    if (!next) continue;
    await c.db.tx(async (t) => {
      await t.run(sql`update orgs set owner = ${next.user_id} where id = ${o.id}`);
      await t.run(
        sql`update org_members set role = 'admin' where org_id = ${o.id} and user_id = ${next.user_id}`,
      );
      await t.run(sql`update plans set customer = null where owner = ${o.id}`);
    });
    await c.db.run(
      sql`insert into admin_log (id, at, actor, action, target) values (${newId('log')}, ${iso(c.now())}, 'forenod', 'owner.changed', ${next.user_id})`,
    );
    const p = await c.db.one(sql`select period_end from plans where owner = ${o.id} and plan <> 'free'`);
    const day = p?.period_end
      ? new Intl.DateTimeFormat(next.lang === 'tr' ? 'tr-TR' : 'en-GB', {
          day: 'numeric',
          month: 'long',
        }).format(new Date(p.period_end))
      : null;
    if (next.email)
      await post(c, {
        kind: 'team',
        to: next.email,
        subject: next.lang === 'tr' ? `${o.name} artık sende` : `${o.name} is yours to run`,
        lines:
          next.lang === 'tr'
            ? [
                `${o.name} takımının sahibi Forenod hesabını kapattı. Takımı bundan sonra sen yönetiyorsun.`,
                ...(day
                  ? [`Planın parası ${day} gününe kadar ödenmiş. Sürsün istersen o günden önce sen üstlen.`]
                  : []),
                { link: 'Takımı aç', url: `${c.env.app}/app/team` },
              ]
            : [
                `The owner of ${o.name} closed their Forenod account. You run the team from now on.`,
                ...(day ? [`The plan is paid until ${day}. To keep it, take it over before then.`] : []),
                { link: 'Open the team', url: `${c.env.app}/app/team` },
              ],
      });
  }
}
export const setShares = async (c: Ctx, u: User, on: boolean): Promise<void> => {
  await c.db.run(sql`update org_members set shares = ${on} where user_id = ${u.id}`);
};
/** One member's last decisions, for an admin, while that member lets them: which kind it was and how it went, never the command or a note. In a sealed study the guesses stay sealed here too. The member can see who looked, and when. */
export async function memberDecisions(c: Ctx, u: User, member: string) {
  const s = await seat(c, u, true);
  const m = await c.db.one(
    sql`select m.shares, u.settings from org_members m join users u on u.id = m.user_id where m.org_id = ${s.org} and m.user_id = ${member}`,
  );
  if (!m) throw new Fail(404, 'no_member');
  if (!m.shares) throw new Fail(403, 'not_shared', 'This person has not let admins see their decisions.');
  const blind = !!(m.settings?.pilot || m.settings?.hide_p);
  const rows = await c.db.as(member, (t) =>
    t.all(
      sql`select at, agent, type, status, outcome, guess, y, auto from decisions where user_id = ${member} and not rehearsal order by at desc limit 60`,
    ),
  );
  if (
    !(await c.db.one(
      sql`select 1 as x from admin_log where actor = ${u.id} and action = 'member.read' and target = ${member} and at > ${iso(c.now() - 3_600_000)}`,
    ))
  )
    await log(c, u, 'member.read', member);
  return {
    decisions: rows.map((d) => ({
      at: d.at,
      agent: d.agent,
      type: d.type,
      status: d.status,
      outcome: d.status === 'open' ? null : d.outcome,
      guess: blind || d.status === 'open' || d.auto ? null : d.guess,
      right: blind || d.auto || d.y === null || d.guess === null ? null : (d.guess === 'approve') === !!d.y,
      auto: d.auto,
    })),
  };
}
/** What an admin sees: the team as a whole, and which actions were handed over. Never one member's decisions, unless that member shares them (then through `memberDecisions`); with fewer than three people active, no totals either. */
export async function teamView(c: Ctx, u: User) {
  const s = await seat(c, u);
  const o = (await c.db.one(sql`select * from orgs where id = ${s.org}`))!;
  const members = await c.db.all(
    sql`select m.user_id, m.role, m.joined_at, m.shares, u.name, u.email from org_members m join users u on u.id = m.user_id where m.org_id = ${s.org} order by m.joined_at`,
  );
  const admin = s.role === 'admin';
  const base = {
    owner: o.owner as string,
    id: o.id as string,
    name: o.name as string,
    domain: o.domain as string | null,
    role: s.role,
    policy: o.policy,
    members: admin
      ? members
      : members.map((m) => ({
          user_id: m.user_id,
          role: m.role,
          name: m.name ?? m.email.split('@')[0],
          joined_at: m.joined_at,
          shares: m.shares,
        })),
    plan: await planOf(c.db, c, u.id),
    /** who lends their echo here, and which of them this person's own agents may ask */ echoes: {
      all: (await lendersOf(c, s.org)).filter((e) => admin || e.user === u.id),
      mine: await lentTo(c, u.id),
    },
  };
  if (!admin)
    return {
      ...base,
      stats: null,
      grants: [],
      log: [],
      invites: [],
      looked: await c.db.all(
        sql`select l.at, u.name, u.email from admin_log l left join users u on u.id = l.actor where l.action = 'member.read' and l.target = ${u.id} order by l.at desc limit 5`,
      ),
    };
  const since = new Date(c.now() - 30 * 86_400_000);
  const each = await Promise.all(
    members.map((m) => c.db.as(m.user_id, (t) => decisionsOf(t, m.user_id, { since }))),
  );
  const active = each.filter((d) => d.length).length;
  const all = each.flat();
  const m = metrics(scored(all), 1);
  const stats =
    active < 3
      ? { active, hidden: true as const }
      : {
          active,
          hidden: false as const,
          decisions: all.filter((d) => d.y !== null).length,
          accuracy: m.n ? m.accuracy : null,
          baseline: m.n ? m.baseline : null,
          saved: all.filter((d) => d.auto).length,
        };
  const grants = await c.db.all(
    sql`select g.type, g.level, g.agent, g.status, g.created_at, g.ended_at, g.end_reason, u.name, u.email from grants g join users u on u.id = g.user_id join org_members m on m.user_id = g.user_id where m.org_id = ${s.org} and not g.rehearsal order by g.created_at desc limit 200`,
  );
  const lg = await c.db.all(
    sql`select l.at, l.action, l.data, u.name, u.email from admin_log l left join users u on u.id = l.actor where l.target = ${s.org} or l.target in (select user_id from org_members where org_id = ${s.org}) order by l.at desc limit 100`,
  );
  const invites = await c.db.all(
    sql`select email, role, expires_at from org_invites where org_id = ${s.org} and used_at is null and expires_at > ${iso(c.now())}`,
  );
  return { ...base, stats, grants, log: lg, invites, looked: [] };
}
