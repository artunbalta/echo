import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { json, sql } from '@forenod/db';
import { merkleProof, merkleRoot, rootBody, sign, type Leaf } from '@forenod/record';
import { label, phrase } from '@forenod/taxonomy';
import { iso, type Ctx } from './env.ts';
import { post, type Lang } from './email.ts';
import { planOf } from './plans.ts';
import { endTrial, trialEnds, trim } from './billing.ts';
import { dailyLetter, weeklyLetter } from './letters.ts';
import { fridayLetter, fridayMail } from './friday.ts';
import { health } from './analytics.ts';
import { sendTurns } from './cohorts.ts';
import { endDue } from './agent.ts';
import { refit } from './shadow.ts';
const DAY = 86_400_000;
const day = (n: number): string => new Date(n).toISOString().slice(0, 10);
/** Once a day, one hash that stands for everybody's record as it was then. Published, so that nobody, this company included, can write history afterwards. */
export async function dailyRoot(
  c: Ctx,
  date = day(c.now()),
): Promise<{ date: string; root: string; size: number } | null> {
  if (await c.db.one(sql`select 1 as x from roots where date = ${date}`)) return null;
  const rows = await c.db.all(
    sql`select u.pub, h.n, h.hash from heads h join users u on u.id = h.user_id where not u.anonymous and h.n > 0`,
  );
  if (!rows.length) return null;
  const leaves: Leaf[] = rows.map((r) => ({ u: r.pub, h: r.hash, n: r.n }));
  const body = { date, root: merkleRoot(leaves), size: leaves.length };
  const sig = sign('forenod-root', rootBody(body), c.key);
  await c.db.tx(async (t) => {
    await t.run(
      sql`insert into roots (date, root, size, sig, body, created_at) values (${date}, ${body.root}, ${body.size}, ${sig}, ${json({ ...body, sig, key: c.key.public })}, ${iso(c.now())})`,
    );
    for (const l of leaves)
      await t.run(
        sql`insert into root_leaves (date, pub, n, hash, path) values (${date}, ${l.u}, ${l.n}, ${l.h}, ${json(merkleProof(leaves, l.u))})`,
      );
  });
  return body;
}
const QUARTER = 900_000;
/** Puts every root that is not out yet where anybody can fetch it: on GitHub when a repository is set, in a folder when Forenod runs on one computer. What fails is tried again every quarter of an hour until it is out. */
export async function publishRoots(c: Ctx): Promise<number> {
  const g = c.env.github_transparency;
  if (!g && !c.env.local) return 0;
  const now = c.now();
  let n = 0;
  for (const r of await c.db.all(
    sql`select to_char(date, 'YYYY-MM-DD') as date, body, created_at from roots where published_at is null and (tried_at is null or tried_at <= ${iso(now - QUARTER)}) order by date limit 30`,
  )) {
    const path = `${r.date.slice(0, 4)}/${r.date}.json`;
    const line = JSON.stringify({ ...r.body, at: new Date(r.created_at).toISOString() }, null, 2) + '\n';
    try {
      if (g) await toGithub(c, g, path, r.date, line);
      else {
        const f = join(c.env.data, 'transparency', path);
        if (!existsSync(f)) {
          mkdirSync(dirname(f), { recursive: true });
          writeFileSync(f, line);
        }
      }
      await c.db.run(
        sql`update roots set published_at = ${iso(now)}, tried_at = ${iso(now)} where date = ${r.date}`,
      );
      n++;
    } catch (e) {
      await c.db.run(sql`update roots set tried_at = ${iso(now)} where date = ${r.date}`);
      const why = e instanceof Error ? e.message : String(e);
      console.error(`[forenod] the root of ${r.date} is not out yet: ${why}`);
      if (now - new Date(r.created_at).getTime() > DAY)
        await once(c, `root late:${r.date}`, async () => {
          for (const a of c.env.admins)
            await post(c, {
              kind: 'alert',
              to: a,
              subject: `The root of ${r.date} is not published`,
              lines: [
                `It has been tried for a day. Last answer: ${why}`,
                'The record itself is fine. Nobody outside can check that day against it until the file is out.',
              ],
            });
        });
      break;
    } // the rest would fail for the same reason
  }
  return n;
}
/** One file a day. A file that is there already must say the same thing. */
async function toGithub(
  c: Ctx,
  g: { repo: string; token: string },
  path: string,
  date: string,
  line: string,
): Promise<void> {
  const url = `https://api.github.com/repos/${g.repo}/contents/roots/${path}`;
  const headers = {
    authorization: `Bearer ${g.token}`,
    accept: 'application/vnd.github+json',
    'user-agent': 'forenod',
    'content-type': 'application/json',
  };
  const r = await c.fetch(url, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ message: `root ${date}`, content: Buffer.from(line).toString('base64') }),
  });
  if (r.ok) return;
  if (r.status !== 422 && r.status !== 409) throw new Error(`GitHub answered ${r.status}`);
  const there = await c.fetch(url, { headers });
  if (!there.ok) throw new Error(`GitHub answered ${r.status}, then ${there.status}`);
  const got = JSON.parse(
    Buffer.from(((await there.json()) as { content: string }).content, 'base64').toString('utf8'),
  ) as { root: string };
  if (got.root !== (JSON.parse(line) as { root: string }).root)
    throw new Error('a different root is published for that day');
}
const once = async (c: Ctx, name: string, f: () => Promise<unknown>): Promise<boolean> => {
  if (
    !(await c.db.run(
      sql`insert into jobs (name, ran_at) values (${name}, ${iso(c.now())}) on conflict (name) do nothing`,
    ))
  )
    return false;
  try {
    const r = await f();
    await c.db.run(sql`update jobs set result = ${json(r ?? {})} where name = ${name}`);
    return true;
  } catch (e) {
    await c.db.run(sql`delete from jobs where name = ${name}`);
    throw e;
  }
};
const clock = (now: number, tz: string): { day: string; hour: number; weekday: string } => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    })
      .formatToParts(new Date(now))
      .map((x) => [x.type, x.value]),
  ) as any;
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekday: p.weekday };
};
const T = (l: Lang, en: string, tr: string): string => (l === 'tr' ? tr : en);
/** Runs every minute or so and does only what is due. Each thing has a name it can be done under once. */
export async function tick(c: Ctx): Promise<{ did: string[] }> {
  const did: string[] = [];
  const now = c.now();
  const run = async (n: string, f: () => Promise<unknown>) => {
    try {
      if (await f()) did.push(n);
    } catch (e) {
      console.error(`[forenod] ${n}:`, e instanceof Error ? e.message : e);
    }
  };
  await run('root', async () => !!(await dailyRoot(c)));
  await run('root out', async () => (await publishRoots(c)) > 0);
  await run('turns', async () => (await sendTurns(c)) > 0);
  await run('ended', async () => (await endDue(c)) > 0);
  await run(
    'open questions',
    async () =>
      (await c.db.run(
        sql`update decisions set status = 'expired', outcome = 'unknown', resolved_at = ${iso(now)} where status = 'open' and at < ${iso(now - DAY)}`,
      )) > 0,
  );
  await run('old codes', async () => {
    await c.db.run(sql`delete from login_tokens where expires_at < ${iso(now - DAY)}`);
    await c.db.run(sql`delete from device_codes where expires_at < ${iso(now - DAY)}`);
    await c.db.run(sql`delete from challenges where expires_at < ${iso(now)}`);
    await c.db.run(sql`delete from oauth_codes where expires_at < ${iso(now - DAY)}`);
    await c.db.run(sql`delete from web_sessions where expires_at < ${iso(now)}`);
    await c.db.run(sql`delete from rate where win < ${Math.floor(now / 1000) - 172_800}`);
    await c.db.run(sql`delete from outbox where created_at < ${iso(now - 90 * DAY)}`);
    await c.db.run(sql`delete from analytics where at < ${iso(now - 400 * DAY)}`);
    await c.db.run(sql`delete from faults where day < ${day(now - 90 * DAY)}`);
    return false;
  });
  await run(
    'guests',
    async () =>
      (await c.db.run(
        sql`delete from users where anonymous and created_at < ${iso(now - 30 * DAY)} and not exists (select 1 from web_sessions s where s.user_id = users.id and s.created_at > ${iso(now - 30 * DAY)})`,
      )) > 0,
  );
  for (const p of await c.db.all(
    sql`select owner from plans where (plan = 'free' and trial_until is not null and trial_until < ${iso(now)} and trial_until > ${iso(now - 2 * DAY)}) or (status = 'past_due' and grace_until < ${iso(now)} and grace_until > ${iso(now - 2 * DAY)})`,
  ))
    if (p.owner.startsWith('usr_'))
      await run('trial over', () => once(c, `trial:${p.owner}:${day(now)}`, () => trim(c, p.owner)));
  const people = await c.db.all(
    sql`select u.id, u.email, u.lang, u.tz, u.settings, u.joined_at from users u where not u.anonymous and u.email is not null and (exists (select 1 from decisions d where d.user_id = u.id) or exists (select 1 from ran_items r where r.user_id = u.id))`,
  );
  for (const u of people) {
    const l = u.lang as Lang;
    const t = clock(now, u.tz || 'UTC');
    const dg = u.settings?.digest ?? 'daily';
    const blind = !!(u.settings?.pilot || u.settings?.hide_p); // a sealed pilot stays sealed in the letters too
    const first = (
      await c.db.one(
        sql`select coalesce((select min(at) from decisions where user_id = ${u.id} and not rehearsal), (select min(at) from ran_items where user_id = ${u.id})) as a`,
      )
    )?.a;
    if (!first) continue;
    const age = now - new Date(first).getTime();
    if (
      dg !== 'off' &&
      t.hour >= 9 &&
      (t.weekday === 'Mon' || (age >= 7 * DAY && age < 8 * DAY)) &&
      age >= 3 * DAY
    )
      await run('weekly', () =>
        once(c, `weekly:${u.id}:${t.weekday === 'Mon' ? t.day : 'first'}`, () =>
          weeklyLetter(c, u.id, { first: age < 8 * DAY, runs: dg === 'weekly' }),
        ),
      );
    if (!blind)
      for (const o of await c.db.all(
        sql`select id, type, level, evidence from offers where user_id = ${u.id} and status = 'open' and not rehearsal and mailed_at is null and created_at < ${iso(now - 300_000)}`,
      ))
        await run('offer mail', async () => {
          if (
            !(await c.db.run(
              sql`update offers set mailed_at = ${iso(now)} where id = ${o.id} and mailed_at is null`,
            ))
          )
            return false;
          await post(c, {
            kind: 'offer',
            to: u.email,
            subject: T(
              l,
              `${label(o.type, 'en')}: hand it over?`,
              `${label(o.type, 'tr')}: devretmek ister misin?`,
            ),
            lines: [
              o.level === 'act_quietly'
                ? T(
                    l,
                    `You have had nothing to correct here for a hundred more. Forenod can do it quietly and tell you once a week.`,
                    'Yüz tane daha oldu, hiç düzeltmedin. Forenod bunu sessizce yapıp haftada bir söyleyebilir.',
                  )
                : T(
                    l,
                    `You said yes ${o.evidence.yes} times out of ${o.evidence.n} when an agent wanted to ${phrase(o.type, 'en')}. Forenod can say yes for you from now on, and tell you each time.`,
                    `Ajanın şunu istediğinde ${o.evidence.n} seferin ${o.evidence.yes} tanesinde evet dedin: ${phrase(o.type, 'tr')}. Artık senin yerine Forenod evet diyebilir ve her seferinde söyler.`,
                  ),
              { link: T(l, 'Look at the offer', 'Teklife bak'), url: `${c.env.app}/app/offers/${o.id}` },
              {
                small: T(
                  l,
                  'Nothing changes unless you accept it on the site.',
                  'Sitede kabul etmedikçe hiçbir şey değişmez.',
                ),
              },
            ],
          });
          return true;
        });
    if (
      dg === 'daily' &&
      t.hour >= 18 &&
      (await c.db.one(
        sql`select 1 as x from decisions where user_id = ${u.id} and auto and not quiet and not rehearsal and at > ${iso(now - DAY)} limit 1`,
      ))
    )
      await run('daily', () =>
        once(c, `daily:${u.id}:${t.day}`, () =>
          dailyLetter(c, { id: u.id, email: u.email, lang: l, tz: u.tz || 'UTC' }),
        ),
      );
    if (u.settings?.reminders && t.hour >= 17 && t.hour < 20) {
      const p = await c.db.one(
        sql`select 1 as x from game_sessions where user_id = ${u.id} and finished_at > ${iso(now - 16 * 3_600_000)}`,
      );
      if (!p)
        await run('ferry', () =>
          once(c, `ferry:${u.id}:${t.day}`, () =>
            post(c, {
              kind: 'ferry',
              to: u.email,
              subject: T(l, 'Your evening minute', 'Akşam dakikan'),
              lines: [
                T(l, 'Three scenes, about a minute.', 'Üç sahne, bir dakika kadar.'),
                { link: T(l, 'Begin', 'Başla'), url: `${c.env.app}/play?daily=1` },
                {
                  small: T(
                    l,
                    'You asked for this reminder. Turn it off in settings.',
                    'Bu hatırlatmayı sen istedin. Ayarlardan kapatabilirsin.',
                  ),
                },
              ],
            }),
          ),
        );
    }
  }
  await run('fridays', async () => {
    for (const p of await fridayMail(c))
      await run('friday', () =>
        once(c, `friday:${p.org}:${p.week}:${p.user}`, () => fridayLetter(c, p.user, p.week)),
      );
    return false;
  });
  for (const p of await c.db.all(
    sql`select owner from plans where cycle = 'once' and plan <> 'free' and period_end > ${iso(now)} and period_end <= ${iso(now + 5 * DAY)}`,
  ))
    await run('trial ends', () => once(c, `trial ends:${p.owner}`, () => trialEnds(c, p.owner)));
  await run('in the dark', () => once(c, `in the dark:${day(now)}`, () => refit(c)));
  await run('health', () =>
    once(c, `health:${day(now)}`, async () => {
      const h = await health(c);
      if (h.rollbacksPer500 !== null && h.auto >= 500 && h.rollbacksPer500 > 1)
        for (const a of c.env.admins)
          await post(c, {
            kind: 'alert',
            to: a,
            subject: 'Rollbacks are above one in 500',
            lines: [
              `${h.rollbacksPer500.toFixed(2)} rollbacks for every 500 actions Forenod allowed. The target is under one.`,
            ],
          });
      return h;
    }),
  );
  await planCheck(c);
  return { did };
}
/** Whoever is past what their plan covers keeps one action on; nothing is deleted. A team's trial that has had its thirty days is over first. */
async function planCheck(c: Ctx): Promise<void> {
  for (const p of await c.db.all(
    sql`select owner from plans where cycle = 'once' and plan <> 'free' and period_end <= ${iso(c.now())}`,
  ))
    await endTrial(c, p.owner);
  for (const r of await c.db.all(
    sql`select user_id, count(*)::int as n from grants where status = 'active' and not rehearsal group by user_id having count(*) > 1`,
  )) {
    const p = await planOf(c.db, c, r.user_id);
    if (p.limits.grants !== null && r.n > p.limits.grants) await trim(c, r.user_id);
  }
}
/** One process, one clock. Live, a scheduler calls /v1/cron/tick instead. */
const G = globalThis as unknown as { __forenodClock?: NodeJS.Timeout };
export function startClock(get: () => Promise<Ctx>): void {
  if (G.__forenodClock) return;
  const go = () =>
    void get()
      .then(tick)
      .catch((e) => console.error('[forenod] clock:', e instanceof Error ? e.message : e));
  G.__forenodClock = setInterval(go, 60_000);
  G.__forenodClock.unref?.();
  setTimeout(go, 3000).unref?.();
}
