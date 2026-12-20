import { sql } from '@forenod/db';
import type { Miss, Need } from '@forenod/model';
import { nameOf, wantsTo } from '@forenod/taxonomy';
import { post, type Lang, type Mail } from './email.ts';
import type { Ctx } from './env.ts';
import { userById, type User } from './account.ts';
import { unasked } from './game.ts';
import { weekOf, weekReport, type Close, type WeekReport } from './reports.ts';

const DAY = 86_400_000;
type Say = (en: string, tr: string) => string;
const sayIn =
  (l: Lang): Say =>
  (en, tr) =>
    l === 'tr' ? tr : en;
const clock = (at: Date | string, l: Lang, tz: string, day = false): string =>
  new Intl.DateTimeFormat(l === 'tr' ? 'tr-TR' : 'en-GB', {
    timeZone: tz || 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...(day ? { weekday: 'short' } : {}),
  }).format(new Date(at));
export const percent = (x: number, l: Lang): string =>
  l === 'tr' ? `%${Math.round(x * 100)}` : `${Math.round(x * 100)}%`;

interface Run {
  id: string;
  at: Date;
  agent: string;
  type: string;
  shape: string | null;
  note: string | null;
  feedback: string | null;
}
const MOST = 100;
/** Everything Forenod allowed and was to tell the person about. What runs quietly is only counted, by kind. */
const runsOf = (c: Ctx, user: string, from: Date, to: Date): Promise<Run[]> =>
  c.db.all<Run>(
    sql`select id, at, agent, type, shape, note, feedback from decisions where user_id = ${user} and auto and not quiet and not rehearsal and at >= ${from} and at < ${to} order by at`,
  );

/** "Allowed `npm test` in api-server at 14:02 (Run tests)", with the one press that takes it back beside it. */
function runLines(c: Ctx, runs: Run[], l: Lang, tz: string, week = false): Mail['lines'] {
  const t = sayIn(l);
  const items = runs.slice(0, MOST).map((r) => {
    const note = r.note ? (JSON.parse(r.note) as { text?: string; repo?: string }) : {};
    const what = `\`${(note.text ?? r.shape ?? nameOf(r.type, l)).replaceAll('`', '’')}\``;
    const at = clock(r.at, l, tz, week);
    const text = t(
      `Allowed ${what}${note.repo ? ` in ${note.repo}` : ''} at ${at} (${nameOf(r.type, 'en')})`,
      `${at}${note.repo ? `, ${note.repo}` : ''}: ${what} için izin verdim (${nameOf(r.type, 'tr')})`,
    );
    if (r.feedback === 'wrong' || r.feedback === 'reverted')
      return { text: `${text}. ${t('You called it wrong.', 'Yanlıştı dedin.')}` };
    return { text, link: t('That was wrong', 'Bu yanlıştı'), url: `${c.env.app}/app?line=${r.id}` };
  });
  return [
    { list: items },
    ...(runs.length > MOST
      ? [t(`And ${runs.length - MOST} more, on the site.`, `${runs.length - MOST} tane daha var, sitede.`)]
      : []),
  ];
}

/** Each evening somebody's grants were used: every run, one by one. */
export async function dailyLetter(
  c: Ctx,
  u: { id: string; email: string; lang: Lang; tz: string },
): Promise<unknown> {
  const now = c.now();
  const runs = await runsOf(c, u.id, new Date(now - DAY), new Date(now + 1000));
  if (!runs.length) return { skipped: true };
  const t = sayIn(u.lang),
    n = runs.length;
  return post(c, {
    kind: 'daily',
    to: u.email,
    subject: t(
      `I said yes ${n} ${n === 1 ? 'time' : 'times'} for you today`,
      `Bugün senin yerine ${n} kez evet dedim`,
    ),
    lines: [
      ...runLines(c, runs, u.lang, u.tz),
      { link: t('See today', 'Bugüne bak'), url: `${c.env.app}/app` },
      {
        small: t(
          'If one of them was wrong, I go back to asking about that kind of thing.',
          'Biri yanlışsa, o tür işlerde sormaya geri dönerim.',
        ),
      },
    ],
  });
}

const DAYS: Record<string, [string, string]> = {
  mon: ['Monday', 'Pazartesi'],
  tue: ['Tuesday', 'Salı'],
  wed: ['Wednesday', 'Çarşamba'],
  thu: ['Thursday', 'Perşembe'],
  fri: ['Friday', 'Cuma'],
  sat: ['Saturday', 'Cumartesi'],
  sun: ['Sunday', 'Pazar'],
};
const TIMES: Record<string, [string, string]> = {
  morning: ['morning', 'sabahı'],
  afternoon: ['afternoon', 'öğleden sonra'],
  evening: ['evening', 'akşamı'],
  night: ['night', 'gecesi'],
};
/** A guess that missed, in one breath: when, what, which way round, and what was different about it. */
export function missText(m: Miss, l: Lang, tz: string): { when: string; what: string } {
  const i = l === 'tr' ? 1 : 0,
    t = sayIn(l);
  const when =
    m.weekday && DAYS[m.weekday]
      ? `${DAYS[m.weekday]![i]}${m.tod && TIMES[m.tod] ? ` ${TIMES[m.tod]![i]}` : ''}`
      : new Intl.DateTimeFormat(l === 'tr' ? 'tr-TR' : 'en-GB', {
          timeZone: tz || 'UTC',
          day: 'numeric',
          month: 'short',
        }).format(m.ts);
  const why =
    m.streak >= 3
      ? t(` ${m.streak} questions in a row.`, ` Üst üste ${m.streak}. soruydu.`)
      : m.novel
        ? t(' It was new in that project.', ' O projede yeniydi.')
        : '';
  const turn =
    m.said === 'no'
      ? t('I expected a yes. You said no.', 'Evet bekliyordum, hayır dedin.')
      : t('I expected a no. You said yes.', 'Hayır bekliyordum, evet dedin.');
  return { when, what: `${wantsTo(m.type, l)}. ${turn}${why}` };
}
/** The nearest thing that stands between a kind of action and an offer. */
export function closeText(x: Pick<Close, 'ready' | 'next' | 'needs'>, l: Lang): string {
  const t = sayIn(l),
    by = Object.fromEntries(x.needs.map((n) => [n.kind, n.left])) as Partial<Record<Need['kind'], number>>;
  const n = Math.max(by.decisions ?? 0, by.approvals ?? 0, by.sure ?? 0, by.sealed ?? 0);
  if (x.ready || !x.needs.length) return t('ready', 'hazır');
  if (by.accuracy && !n) return t('I still guess it wrong too often', 'hâlâ sık yanılıyorum');
  const days = by.days ?? 0;
  if (n)
    return days > 1
      ? t(`${n} more decisions, on ${days} more days`, `${days} ayrı günde ${n} karar daha`)
      : t(`${n} more decision${n === 1 ? '' : 's'}`, `${n} karar daha`);
  const wait = Math.max(days, by.shadow_days ?? 0);
  return wait
    ? t(`${wait} more day${wait === 1 ? '' : 's'}`, `${wait} gün daha`)
    : t(
        `${by.shadow_n ?? 1} more decisions of any kind`,
        `herhangi bir konuda ${by.shadow_n ?? 1} karar daha`,
      );
}

function weeklyLines(
  c: Ctx,
  r: WeekReport,
  l: Lang,
  tz: string,
  runs: Run[],
  /** how many kinds of work it never asked about can be gone over */ left: number,
): Mail['lines'] {
  const t = sayIn(l),
    x = r.report,
    out: Mail['lines'] = [];
  if (x.decisions)
    out.push(
      t(
        `${x.decisions} decisions. ${x.sealed} had a sealed guess${x.local ? `: ${x.server} on our server, ${x.local} on your computer while it was offline` : ''}.`,
        `${x.decisions} karar. ${x.sealed} tanesinde mühürlü tahmin vardı${x.local ? `: ${x.server} tanesi sunucumuzda, ${x.local} tanesi çevrimdışıyken bilgisayarında` : ''}.`,
      ),
    );
  if (r.blind)
    out.push(
      t(
        'You asked not to see how it is going, so this letter has no score in it.',
        'Nasıl gittiğini görmemeyi istedin, o yüzden bu mektupta puan yok.',
      ),
    );
  else if (x.sealed)
    out.push(
      t(
        `I called ${x.right} of them (${percent(x.right / x.sealed, 'en')}). Somebody who only sees the situation would have called ${x.baseline} (${percent(x.baseline / x.sealed, 'en')}).`,
        `${x.right} tanesini bildim (${percent(x.right / x.sealed, 'tr')}). Yalnız durumu gören biri ${x.baseline} tanesini bilirdi (${percent(x.baseline / x.sealed, 'tr')}).`,
      ),
    );
  if (x.rows.length && !r.blind)
    out.push({
      table: [
        [
          t('Action', 'İş'),
          t('Decisions', 'Karar'),
          t('You said yes', 'Evet dedin'),
          t('I was right', 'Bildim'),
          t('Situation alone', 'Yalnız durum'),
        ],
        ...x.rows
          .slice(0, 12)
          .map((q) => [
            nameOf(q.type, l),
            `${q.n}`,
            `${q.approved}`,
            q.scored ? `${q.right}` : '–',
            q.scored ? `${q.baseline}` : '–',
          ]),
      ],
    });
  if (x.change !== null && x.before)
    out.push(
      t(
        `The week before I called ${percent(x.before.accuracy, 'en')}, this week ${percent(x.metrics.accuracy, 'en')}.`,
        `Önceki hafta ${percent(x.before.accuracy, 'tr')} bilmiştim, bu hafta ${percent(x.metrics.accuracy, 'tr')}.`,
      ),
    );
  if (x.misses.length)
    out.push(
      { head: t('Where I was wrong', 'Nerede yanıldım') },
      ...x.misses.slice(0, 2).map((m) => {
        const s = missText(m, l, tz);
        return `${s.when}: ${s.what}`;
      }),
    );
  if (r.allowed.length)
    out.push(
      { head: t('What I allowed for you', 'Senin yerine izin verdiklerim') },
      {
        table: [
          [t('Action', 'İş'), t('Allowed', 'İzin'), t('Kept', 'Kaldı'), t('You took back', 'Geri aldın')],
          ...r.allowed.map((a) => [
            `${nameOf(a.type, l)}${a.quiet ? t(' (quietly)', ' (sessizce)') : ''}`,
            `${a.n}`,
            `${a.kept}`,
            `${a.back}`,
          ]),
        ],
      },
    );
  if (runs.length) out.push(...runLines(c, runs, l, tz, true));
  if (left > 1 && r.ran.length)
    out.push(
      { head: t('Without asking you', 'Sana sormadan') },
      {
        list: r.ran.slice(0, 6).map((a) => ({
          text: `${nameOf(a.type, l)}: ${a.n.toLocaleString(l)} ${t(a.n === 1 ? 'time' : 'times', 'kez')}`,
        })),
      },
      { link: t('The questions it never asked', 'Sormadığı sorular'), url: `${c.env.app}/play?back=1` },
    );
  if (r.close.length)
    out.push(
      { head: t('Close to an offer', 'Teklife yakın') },
      {
        list: r.close.map((q) => ({
          text: `${nameOf(q.type, l)}: ${closeText(q, l)}`,
          ...(q.offer
            ? { link: t('Look at the offer', 'Teklife bak'), url: `${c.env.app}/app/offers/${q.offer}` }
            : {}),
        })),
      },
    );
  if (x.game)
    out.push(
      t(
        `Game-you and work-you agree on ${percent(x.game.game, 'en')} of your decisions.`,
        `Oyundaki sen ile işteki sen, kararlarının ${percent(x.game.game, 'tr')} kadarında aynı.`,
      ),
    );
  return out;
}
/** Once a week: how the guesses went, and everything that was allowed, the quiet kinds too. It goes out when there is something to tell. */
export async function weeklyLetter(
  c: Ctx,
  user: string,
  o: {
    /** their first seven days, which need not begin on a Monday */ first: boolean;
    /** they chose one letter a week, so the runs are listed here */ runs: boolean;
  },
): Promise<unknown> {
  const u = (await userById(c, user)) as User,
    l = u.lang,
    t = sayIn(l);
  const last = new Date(weekOf(c.now(), u.tz).from - 4 * DAY).toISOString().slice(0, 10);
  const r = await weekReport(c, u, o.first ? undefined : last),
    x = r.report;
  const n = r.allowed.reduce((s, a) => s + a.n, 0);
  // an agent that asks nothing leaves nothing to guess: then what it did without asking is the thing to tell
  const did = r.ran.reduce((s, a) => s + a.n, 0);
  const left = did ? (await c.db.as(u.id, (q) => unasked(q, c, u))).length : 0;
  if (x.sealed < 3 && !n && left < 2) return { skipped: true };
  const runs = o.runs ? await runsOf(c, u.id, new Date(r.from), new Date(r.to)) : [];
  const subject =
    x.sealed < 3
      ? n
        ? t(
            `I said yes ${n} ${n === 1 ? 'time' : 'times'} for you this week`,
            `Bu hafta senin yerine ${n} kez evet dedim`,
          )
        : t(
            `Your agent did ${did.toLocaleString('en')} things without asking`,
            `Ajanın bu hafta sormadan ${did.toLocaleString('tr')} iş yaptı`,
          )
      : r.blind
        ? t(`${x.sealed} guesses sealed this week`, `Bu hafta ${x.sealed} tahmin mühürlendi`)
        : t(
            `I called ${x.right} of your ${x.sealed} decisions`,
            `${x.sealed} kararından ${x.right} tanesini bildim`,
          );
  return post(c, {
    kind: 'weekly',
    to: u.email!,
    subject,
    lines: [
      ...weeklyLines(c, r, l, u.tz, runs, left),
      {
        link: t('Read your week', 'Haftanı oku'),
        url: `${c.env.app}/app/week${r.first ? '' : `?week=${r.week}`}`,
      },
    ],
  });
}
