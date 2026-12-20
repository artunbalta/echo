import { sql } from '@forenod/db';
import { WAYS } from '@forenod/game';
import { gap, wilson, type Interval, type Pairs } from '@forenod/model';
import { Fail, iso, type Ctx } from './env.ts';
import { post, type Lang, type Mail } from './email.ts';
import { percent } from './letters.ts';
import { hidden, wall } from './reports.ts';
import type { ForkData } from './person.ts';
import { userById, type User } from './account.ts';

/**
 * One page a week for a team that has been lent an echo: how much it was asked, how much of that it answered, and how often it was right.
 * Every number here is counted from what was sealed before it was said. Nobody's single decisions are on it: what an echo got wrong is
 * shown to its owner, and to admins only if the owner lets them. Who asked is on it for nobody. In the first two weeks an echo says
 * nothing and its owner settles everything: what it would have said is counted the same way, and called that.
 */
const DAY = 86_400_000;
/** The page closes on a Friday at three in the afternoon, by the clock of the team's owner, and the next one opens. */
const HOUR = 15;
/** Knowing the person has to beat the agent alone by this much, or it adds nothing worth having. */
export const BAR = 0.1;

const add = (day: string, n: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** The moment a clock in this place shows that hour of that day. */
export function momentOf(day: string, hour: number, tz: string): number {
  const want = Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
  let t = want;
  // once for the place's distance from Greenwich, and once more for a day on which that changes
  for (let i = 0; i < 2; i++) {
    const w = wall(t, tz);
    t += want - (Date.parse(`${w.day}T00:00:00Z`) + (t - w.midnight));
  }
  return t;
}
export interface PageTime {
  /** the Friday it closes on */ id: string;
  from: number;
  to: number;
}
/** The page that is open at this moment. */
export function pageOf(now: number, tz: string): PageTime {
  const w = wall(now, tz);
  let id = add(w.day, (4 - w.weekday + 7) % 7);
  if (now >= momentOf(id, HOUR, tz)) id = add(id, 7);
  return pageNamed(id, tz);
}
const pageNamed = (id: string, tz: string): PageTime => ({
  id,
  from: momentOf(add(id, -7), HOUR, tz),
  to: momentOf(id, HOUR, tz),
});

// What is counted
/** One question to one echo, as the table keeps it: letters and times, no words. */
export interface AskRow {
  said: 'take' | 'own' | 'call' | 'wait';
  /** asked before, by somebody else or in another app */ again: boolean;
  /** one of the first it was sure of, or picked by lot: its owner settles it too */ drawn: boolean;
  /** asked while it only kept score: whether it would have answered. Null once it answers */ would:
    boolean | null;
  forgotten: boolean;
  ways: number;
  /** the echo's guess, what the agent that asked would have picked, and what the owner chose */ pick:
    string | null;
  beside: string | null;
  answer: string | null;
  at: number;
  looked: number | null;
  settled: number | null;
}
export interface Share {
  n: number;
  right: number;
  /** where the true share could be */ ci: Interval | null;
}
export interface Count {
  asked: number;
  /** it was sure */ guessed: number;
  /** its owner had settled the same question before, and it passed that on */ own: number;
  /** it did not know, and they went on by themselves because it was small */ call: number;
  /** it did not know, and they were told so */ wait: number;
  /** asked while it only kept score, and how many of those it would have answered: they are passed on like the rest */ quiet: number;
  would: number;
  /** answered, and never put in front of its owner */ off: number;
  /** what it was sure of that went to the owner as well, and was settled without knowing its guess */ checked: Share;
  /** the same ones, where the agent that asked had said first what it would pick itself */ beside: {
    n: number;
    echo: number;
    agent: number;
  };
  /** answers the owner went and settled though nobody had picked them */ chosen: {
    n: number;
    right: number;
  };
  /** looked at before choosing, or deleted: not counted as checked */ aside: number;
  /** gone to the owner as well and still to be settled, now */ open: number;
}
const inside = (t: number | null, from: number, to: number): boolean => t !== null && t >= from && t < to;
/** It is a check on the echo only if it went to its owner whatever it said, and was settled blind. */
const blindly = (r: AskRow): boolean => !r.again && !r.forgotten && r.looked === null;
/** It said which way, or would have. */
const sure = (r: AskRow): boolean => r.said === 'take' || r.would === true;
const same = (r: AskRow): boolean => r.pick === r.answer;
/** What was asked counts in the week it was asked, and what was checked in the week it was settled, so a page that has closed does not change any more. */
export function countOf(rows: AskRow[], from: number, to: number): Count {
  const asked = rows.filter((r) => inside(r.at, from, to));
  const n = (f: (r: AskRow) => boolean, of = asked): number => of.filter(f).length;
  const done = rows.filter((r) => sure(r) && blindly(r) && inside(r.settled, from, to));
  const checked = done.filter((r) => r.drawn),
    chosen = done.filter((r) => !r.drawn),
    both = checked.filter((r) => r.beside !== null);
  return {
    asked: asked.length,
    guessed: n((r) => r.said === 'take'),
    own: n((r) => r.said === 'own'),
    call: n((r) => r.said === 'call'),
    wait: n((r) => r.said === 'wait'),
    quiet: n((r) => r.would !== null),
    would: n((r) => r.would === true),
    // asked again it was answered again, and its owner still had it in front of them only once
    off: n((r) => r.said === 'own' || (r.said === 'take' && (r.again || !r.drawn))),
    checked: {
      n: checked.length,
      right: n(same, checked),
      ci: wilson(n(same, checked), checked.length),
    },
    beside: { n: both.length, echo: n(same, both), agent: n((r) => r.beside === r.answer, both) },
    chosen: { n: chosen.length, right: n(same, chosen) },
    aside: rows.filter(
      (r) =>
        sure(r) &&
        r.drawn &&
        !r.again &&
        (r.forgotten || r.looked !== null) &&
        inside(r.looked ?? r.settled ?? r.at, from, to),
    ).length,
    open: n((r) => sure(r) && r.drawn && blindly(r) && r.settled === null),
  };
}
export interface Whole {
  /** how many more in a hundred its sealed guess got right than the agent alone */ by: number;
  ci: Interval;
  /** settled questions this rests on */ n: number;
  /** over: better by the bar at the least. under: worse than the bar at the most. early: it can still be either. */ say:
    'over' | 'under' | 'early';
}
/**
 * Every question together, those it was not sure of too: there its guess was sealed and kept to itself. Of what it answers only some is
 * checked, and of the rest all is, as everything is while it only keeps score. So each sort counts for as many as were asked.
 */
export function wholeOf(rows: AskRow[], to: number): Whole | null {
  const sort = (f: (r: AskRow) => boolean): Pairs & { of: number } => {
    const all = rows.filter((r) => !r.again && !r.forgotten && r.at < to && f(r));
    const done = all.filter(
      (r) =>
        r.looked === null &&
        r.settled !== null &&
        r.settled < to &&
        r.beside !== null &&
        (r.said !== 'take' || r.drawn),
    );
    return {
      of: all.length,
      n: done.length,
      first: done.filter((r) => same(r) && r.beside !== r.answer).length,
      second: done.filter((r) => !same(r) && r.beside === r.answer).length,
    };
  };
  const kinds = [
    sort((r) => r.said === 'take'),
    sort((r) => r.would === true),
    sort((r) => (r.said === 'wait' || r.said === 'call') && r.would !== true),
  ];
  const g = gap(kinds);
  return (
    g && {
      ...g,
      n: kinds.reduce((a, k) => a + k.n, 0),
      say: g.ci[0] >= BAR ? 'over' : g.ci[1] < BAR ? 'under' : 'early',
    }
  );
}

export interface Wrong {
  title: string;
  /** it only kept score then: this is what it would have said */ would?: true;
  said: string;
  chose: string;
  at: string;
}
export interface FridayEcho {
  handle: string;
  name: string;
  mine: boolean;
  paused: boolean;
  since: string;
  /** until when it only keeps score, or kept */ quiet_until: string | null;
  /** its owner is in a sealed study, or does not want to see how it goes: then there is nothing here but counts */ blind: boolean;
  week: Count;
  all: Count;
  whole: Whole | null;
  /** how many it turned out to have got wrong, this week */ wrongs: number;
  /** which ones: for its owner, and for an admin while the owner lets them */ wrong: Wrong[] | null;
}
export interface Friday {
  team: string;
  admin: boolean;
  page: { id: string; from: string; to: string; open: boolean };
  /** every page there is, the newest first */ pages: string[];
  tz: string;
  echoes: FridayEcho[];
}
const sealed = (c: Count): Count => ({
  ...c,
  checked: { n: c.checked.n, right: 0, ci: null },
  beside: { n: 0, echo: 0, agent: 0 },
  chosen: { n: c.chosen.n, right: 0 },
});
const time = (v: unknown): number | null => (v ? new Date(v as string).getTime() : null);
/**
 * The page as one person may see it. An admin sees every echo that is lent in the team, anybody else their own and those lent to them.
 * An echo that is no longer lent is on no page, the old ones included: taking it back takes its numbers back too.
 */
export async function fridayOf(c: Ctx, u: User, week?: string): Promise<Friday> {
  const o = await c.db.one(
    sql`select o.id, o.name, m.role, w.tz from org_members m join orgs o on o.id = m.org_id join users w on w.id = o.owner where m.user_id = ${u.id}`,
  );
  if (!o) throw new Fail(404, 'no_team', 'You are in no team.');
  const admin = o.role === 'admin',
    tz = (o.tz as string) || 'UTC',
    now = c.now();
  const loans = await c.db.all(
    sql`select l.*, u.name, u.email, u.settings from loans l join users u on u.id = l.user_id join org_members m on m.org_id = l.org_id and m.user_id = l.user_id where l.org_id = ${o.id} and l.status <> 'ended' and (${admin} or l.user_id = ${u.id} or l.everyone or ${u.id}::text = any(l.people)) order by l.made_at, l.id`,
  );
  const running = pageOf(now, tz);
  const first = Math.min(now, ...loans.map((l) => new Date(l.made_at).getTime()));
  const pages: string[] = [];
  for (let id = running.id; pageNamed(id, tz).to > first && pages.length < 60; id = add(id, -7))
    pages.push(id);
  if (week !== undefined && !pages.includes(week)) throw new Fail(404, 'no_page', 'There is no such page.');
  // by itself it opens at the last page that has closed, or at the first one while that is still being written
  const page = pageNamed(week ?? pages[1] ?? running.id, tz);
  const rows = loans.length
    ? await c.db.all(
        sql`select a.*, q.data from asks a left join questions q on q.id = a.question where a.loan_id = any(${loans.map((l) => l.id as string)}) and a.at < ${iso(page.to)} order by a.at`,
      )
    : [];
  const echoes = loans
    .filter((l) => new Date(l.made_at).getTime() < page.to)
    .map((l): FridayEcho => {
      const mine = l.user_id === u.id;
      const blind = !!l.settings?.pilot || (mine && hidden(u));
      const own = rows.filter((r) => r.loan_id === l.id);
      const asks = own.map((r): AskRow => ({
        said: r.said,
        again: r.again,
        drawn: r.drawn,
        would: r.would,
        forgotten: r.forgotten,
        ways: r.ways,
        pick: r.pick,
        beside: r.beside,
        answer: r.answer,
        at: new Date(r.at).getTime(),
        looked: time(r.looked_at),
        settled: time(r.settled_at),
      }));
      const wrong = own.filter(
        (r, i) =>
          sure(asks[i]!) &&
          !r.again &&
          !r.forgotten &&
          !same(asks[i]!) &&
          inside(asks[i]!.settled, page.from, page.to),
      );
      const week = countOf(asks, page.from, page.to),
        all = countOf(asks, 0, page.to);
      const way = (d: ForkData, k: string): string => d.options[WAYS.indexOf(k)]?.label ?? '';
      return {
        handle: l.handle,
        name: l.name || (l.email as string | null)?.split('@')[0] || l.handle,
        mine,
        paused: l.status !== 'on',
        since: iso(new Date(l.made_at).getTime()),
        quiet_until: l.quiet_until ? iso(new Date(l.quiet_until).getTime()) : null,
        blind,
        week: blind ? sealed(week) : week,
        all: blind ? sealed(all) : all,
        whole: blind ? null : wholeOf(asks, page.to),
        wrongs: blind ? 0 : wrong.length,
        wrong:
          blind || !(mine || (admin && l.shows))
            ? null
            : wrong
                .filter((r) => r.data)
                .map((r) => ({
                  title: (r.data as ForkData).title,
                  ...(r.would ? { would: true as const } : {}),
                  said: way(r.data, r.pick),
                  chose: way(r.data, r.answer),
                  at: iso(new Date(r.settled_at).getTime()),
                })),
      };
    });
  return {
    team: o.name,
    admin,
    page: { id: page.id, from: iso(page.from), to: iso(page.to), open: page.to > now },
    pages,
    tz,
    echoes,
  };
}

// In words. The page and the letter say the same, so the sentences are made once.
type Say = (en: string, tr: string) => string;
const sayIn =
  (l: Lang): Say =>
  (en, tr) =>
    l === 'tr' ? tr : en;
/** Fewer than this is a small number, and is called one. */
export const FEW = 30;
/** Everything that has to be said beside the numbers of one echo, in both languages. `at` is when the page closes, or now while it is open. */
export function wordsOf(e: FridayEcho, l: Lang, page?: { at: number; tz: string }): string[] {
  const t = sayIn(l),
    pc = (x: number): string => percent(x, l),
    who = e.mine ? t('you', 'sen') : e.name,
    { checked: k, open } = e.all,
    out: string[] = [];
  if (page && e.quiet_until && Date.parse(e.quiet_until) > page.at)
    out.push(
      t(
        `For now it only keeps score: every question goes to ${who}, and nobody is told what it would have said. It starts to answer on ${dayOf(e.quiet_until, l, page.tz)}.`,
        `Şimdilik yalnız puan tutuyor: her soru ${e.mine ? 'sana' : 'sahibine'} gidiyor, ne diyeceği kimseye söylenmiyor. ${dayOf(e.quiet_until, l, page.tz)} günü cevap vermeye başlar.`,
      ),
    );
  else if (e.week.quiet)
    out.push(
      t(
        `${e.week.quiet === e.week.asked ? 'It only kept score when it was asked this week' : `It still only kept score for ${e.week.quiet} of these`}: ${e.week.quiet === 1 ? 'that one' : 'those'} went to ${who}, and nobody was told what it would have said.`,
        `Bu haftaki soruların ${e.week.quiet} tanesi yalnız puan tuttuğu günlere denk geldi: ${e.mine ? 'sana' : 'sahibine'} gittiler, ne diyeceği kimseye söylenmedi.`,
      ),
    );
  if (e.blind)
    return [
      ...out,
      t(
        'How often it was right is not shown: its owner is in a sealed study, or does not want to see it.',
        'Ne sıklıkta bildiği gösterilmiyor: sahibi mühürlü bir çalışmada ya da bunu görmek istemiyor.',
      ),
    ];
  if (!k.n)
    out.push(
      e.all.guessed + e.all.would
        ? t(
            `${e.all.guessed ? 'None of its answers has been checked yet, so nobody can say how good they are.' : 'Nothing it was sure of has been settled yet, so nobody can say how good its guesses are.'}${open ? ` ${open} of them ${open === 1 ? 'waits' : 'wait'} for ${who}.` : ''}`,
            `${e.all.guessed ? 'Henüz hiçbir cevabı denetlenmedi' : 'Emin olduklarının hiçbirine henüz karar verilmedi'}, o yüzden ne kadar iyi olduğunu kimse söyleyemez.${open ? ` ${open} tanesi ${e.mine ? 'seni' : 'sahibini'} bekliyor.` : ''}`,
          )
        : t(
            'It hasn’t been sure of anything yet, so there is no answer to check.',
            'Henüz hiçbir şeyden emin olmadı, denetlenecek bir cevap yok.',
          ),
    );
  else
    out.push(
      t(
        `${k.n === 1 ? `${k.right ? 'Right' : 'Wrong'} the one time it was checked.` : `Right ${k.right} of the ${k.n} times it was checked.`} ${k.n < FEW ? 'That is a small number: the' : 'The'} true share could be anywhere from ${pc(k.ci![0])} to ${pc(k.ci![1])}.`,
        `${k.n === 1 ? `Denetlenen tek cevabını ${k.right ? 'bildi' : 'bilemedi'}.` : `Denetlenen ${k.n} cevabın ${k.right} tanesini bildi.`} ${k.n < FEW ? 'Bu küçük bir sayı: gerçek' : 'Gerçek'} oran ${pc(k.ci![0])} ile ${pc(k.ci![1])} arasında herhangi bir yerde olabilir.`,
      ),
    );
  const w = e.whole,
    points = (x: number): number => Math.round(Math.abs(x) * 100);
  if (w) {
    const bar = points(BAR),
      n = points(w.by),
      [lo, hi] = w.ci.map((x) => Math.round(x * 100)) as [number, number];
    const far = (x: number): string =>
      x < 0 ? t(`${-x} points worse`, `${-x} puan geride`) : t(`${x} points better`, `${x} puan önde`);
    out.push(
      (!n
        ? t(
            `On every question together, the echo’s sealed guess matched ${who} as often as the agent alone did.`,
            'Bütün sorulara birlikte bakınca, yankının mühürlü tahmini de ajanın tek başına seçtiği de aynı sıklıkta tuttu.',
          )
        : w.by < 0
          ? t(
              `On every question together, the agent alone matched ${who} ${n} points more often than the echo did.`,
              `Bütün sorulara birlikte bakınca, ajan tek başına yankıdan ${n} puan daha sık bildi.`,
            )
          : t(
              `On every question together, the echo’s sealed guess matched ${who} ${n} points more often than the agent alone.`,
              `Bütün sorulara birlikte bakınca, yankının mühürlü tahmini ajanın tek başına seçtiğinden ${n} puan daha sık tuttu.`,
            )) +
        t(
          ` That is from ${w.n} questions: the truth could be anywhere from ${far(lo)} to ${far(hi)}.`,
          ` Bu ${w.n} soruya dayanıyor: gerçek, ${far(lo)} ile ${far(hi)} arasında herhangi bir yerde olabilir.`,
        ),
      w.say === 'over'
        ? t(
            `That clears our own bar of ${bar} points.`,
            `Bu, kendi koyduğumuz ${bar} puanlık çıtanın üstünde.`,
          )
        : w.say === 'under'
          ? t(
              `That is under our own bar of ${bar} points: here, knowing the person adds too little to pay for.`,
              `Bu, kendi koyduğumuz ${bar} puanlık çıtanın altında: kişiyi tanımak burada parasını hak edecek kadar katmıyor.`,
            )
          : t(
              `Our own bar is ${bar} points. It is too early to say on which side of it this is.`,
              `Kendi koyduğumuz çıta ${bar} puan. Bunun hangi yanında olduğunu söylemek için erken.`,
            ),
    );
  } else if (e.all.asked)
    out.push(
      t(
        'Too little has been settled yet to hold it against what the agent would have done alone.',
        'Ajanın tek başına yapacağıyla karşılaştırmak için henüz yeterince soruya karar verilmedi.',
      ),
    );
  return out;
}
const of = (k: number, n: number): string => (n ? `${k} / ${n}` : '–');
/** What stands in the table, for the page and the letter alike. */
export function rowsOf(e: FridayEcho, l: Lang): { name: string; note: string; week: string; all: string }[] {
  const t = sayIn(l),
    who = e.mine ? t('you', 'sen') : e.name,
    a = e.week,
    b = e.all;
  return [
    {
      name: t('Asked', 'Soruldu'),
      note: t('Times an agent brought it a choice', 'Bir ajanın ona kaç kez seçim getirdiği'),
      week: `${a.asked}`,
      all: `${b.asked}`,
    },
    {
      name: t('Answered', 'Cevap verdi'),
      note: b.own
        ? t(
            `It was sure, or ${e.mine ? 'you' : 'its owner'} had settled the same before`,
            `Emindi ya da ${e.mine ? 'sen aynısına önceden karar vermiştin' : 'sahibi aynısına önceden karar vermişti'}`,
          )
        : t('It was sure', 'Emindi'),
      week: `${a.guessed + a.own}`,
      all: `${b.guessed + b.own}`,
    },
    ...(b.quiet
      ? [
          {
            name: t('Would have answered', 'Cevap verirdi'),
            note: t(
              'It was sure and said nothing, because it only kept score',
              'Emindi ama yalnız puan tuttuğu için bir şey söylemedi',
            ),
            week: `${a.would}`,
            all: `${b.would}`,
          },
        ]
      : []),
    {
      name: t(`Taken off ${who}`, e.mine ? 'Senden alınan soru' : 'Sahibinden alınan soru'),
      note: e.mine
        ? t('Answered, and never put in front of you', 'Cevaplandı, önüne hiç gelmedi')
        : t('Answered, and never put in front of them', 'Cevaplandı, sahibinin önüne hiç gelmedi'),
      week: `${a.off}`,
      all: `${b.off}`,
    },
    {
      name: t(`Passed on to ${who}`, e.mine ? 'Sana iletilen' : 'Sahibine iletilen'),
      note: b.quiet
        ? t('It wasn’t sure, or it only kept score', 'Emin değildi ya da yalnız puan tutuyordu')
        : t('It wasn’t sure, and said so', 'Emin değildi ve bunu söyledi'),
      week: `${a.call + a.wait}`,
      all: `${b.call + b.wait}`,
    },
    ...(e.blind
      ? []
      : [
          {
            name: t('Right', 'Bildi'),
            note: b.quiet
              ? t(
                  `Of what it was sure of, where ${e.mine ? 'you' : 'its owner'} chose without knowing its guess`,
                  `Emin olup da ${e.mine ? 'senin' : 'sahibinin'} tahminini bilmeden karar verdiği sorularda`,
                )
              : t(
                  `Of its answers that went to ${e.mine ? 'you' : 'its owner'} as well, and were settled without knowing what it had said`,
                  `${e.mine ? 'Sana' : 'Sahibine'} de giden ve ne dendiği bilinmeden karar verilen cevaplarında`,
                ),
            week: of(a.checked.right, a.checked.n),
            all: of(b.checked.right, b.checked.n),
          },
          {
            name: t('The agent alone', 'Ajan tek başına'),
            note: t(
              'What it would have picked itself, on the same ones: it has read the project and doesn’t know the person',
              'Aynılarında kendi seçeceği: projeyi okumuş, kişiyi tanımıyor',
            ),
            week: of(a.beside.agent, a.beside.n),
            all: of(b.beside.agent, b.beside.n),
          },
        ]),
  ];
}
const dayOf = (at: string | number, l: Lang, tz: string, hour = false): string =>
  new Intl.DateTimeFormat(l === 'tr' ? 'tr-TR' : 'en-GB', {
    timeZone: tz,
    day: 'numeric',
    month: 'long',
    ...(hour ? { weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  }).format(new Date(at));

/** The same page as a letter. It goes out when there is something on it, or when there was the week before and now there is nothing. */
export async function fridayLetter(c: Ctx, user: string, week: string): Promise<unknown> {
  const u = (await userById(c, user)) as User,
    l = u.lang,
    t = sayIn(l);
  const f = await fridayOf(c, u, week);
  // an admin gets every echo there is, and anybody else only their own
  const echoes = f.echoes.filter((e) => f.admin || e.mine);
  const asked = echoes.reduce((a, e) => a + e.week.asked, 0),
    answered = echoes.reduce((a, e) => a + e.week.guessed + e.week.own, 0);
  const news = asked || echoes.some((e) => e.week.checked.n || e.wrongs);
  if (!news) {
    const before = f.pages[f.pages.indexOf(week) + 1];
    const was = before ? (await fridayOf(c, u, before)).echoes.some((e) => e.week.asked) : false;
    const fresh = echoes.some((e) => e.since >= f.page.from);
    if (!was && !fresh) return { skipped: true };
  }
  const lines: Mail['lines'] = [
    t(
      `${f.team}, from ${dayOf(f.page.from, l, f.tz, true)} to ${dayOf(f.page.to, l, f.tz, true)}.`,
      `${f.team}: ${dayOf(f.page.from, l, f.tz, true)} ile ${dayOf(f.page.to, l, f.tz, true)} arası.`,
    ),
  ];
  if (!news)
    lines.push(
      t(
        'Nobody’s agent asked a lent echo this week. An agent asks by itself when the project’s CLAUDE.md or AGENTS.md says so. The line to put there is on your team’s page.',
        'Bu hafta kimsenin ajanı ödünç verilen bir yankıya sormadı. Projenin CLAUDE.md ya da AGENTS.md dosyası söylerse ajan kendiliğinden sorar. Oraya konacak satır takım sayfanda.',
      ),
      { link: t('Open the team', 'Takımı aç'), url: `${c.env.app}/app/team#echoes` },
    );
  else
    for (const e of echoes) {
      lines.push(
        { head: e.mine ? t('Your echo', 'Yankın') : e.name },
        {
          table: [
            ['', t('This week', 'Bu hafta'), t(`Since ${dayOf(e.since, 'en', f.tz)}`, 'Baştan beri')],
            ...rowsOf(e, l).map((r) => [r.name, r.week, r.all]),
          ],
        },
        ...wordsOf(e, l, { at: Math.min(c.now(), Date.parse(f.page.to)), tz: f.tz }),
      );
      if (e.wrongs)
        lines.push(
          e.wrong
            ? {
                list: e.wrong.map((w) => ({
                  text: t(
                    `“${w.title}” ${w.would ? 'It would have said' : 'It said'}: ${w.said}. ${e.mine ? 'You' : e.name} chose: ${w.chose}.`,
                    `“${w.title}” ${w.would ? 'Yankının diyeceği' : 'Yankının dediği'}: ${w.said}. ${e.mine ? 'Senin seçtiğin' : 'Sahibinin seçtiği'}: ${w.chose}.`,
                  ),
                })),
              }
            : t(
                `It turned out wrong ${e.wrongs === 1 ? 'once' : `${e.wrongs} times`} this week. ${e.name} hasn’t opened those to admins.`,
                `Bu hafta ${e.wrongs} kez yanıldığı görüldü. Sahibi bunları yöneticilere açmadı.`,
              ),
        );
    }
  if (news)
    lines.push({ link: t('Open the page', 'Sayfayı aç'), url: `${c.env.app}/app/team/friday?w=${week}` });
  lines.push(
    {
      small: t(
        'These numbers are about guesses, not about people. The terms forbid using them to judge anybody.',
        'Bu sayılar tahminler hakkında, insanlar hakkında değil. Koşullar, bunlarla birini değerlendirmeyi yasaklar.',
      ),
    },
    {
      small: f.admin
        ? t(
            'You get this because you run the team. Letters can be turned off in your settings.',
            'Bunu takımı yönettiğin için alıyorsun. Mektupları ayarlarından kapatabilirsin.',
          )
        : t(
            'You get this because your echo is lent. Letters can be turned off in your settings.',
            'Bunu yankını ödünç verdiğin için alıyorsun. Mektupları ayarlarından kapatabilirsin.',
          ),
    },
  );
  return post(c, {
    kind: 'friday',
    to: u.email!,
    subject: !news
      ? t('Friday: nobody asked this week', 'Cuma: bu hafta kimse sormadı')
      : asked && echoes.every((e) => e.week.quiet === e.week.asked)
        ? t(
            `Friday: asked ${asked === 1 ? 'once' : `${asked} times`}, and only keeping score`,
            `Cuma: ${asked} kez soruldu, yalnız puan tutuldu`,
          )
        : echoes.length === 1
          ? t(
              `Friday: ${echoes[0]!.mine ? 'your echo' : `the echo of ${echoes[0]!.name}`} answered ${answered} of ${asked}`,
              `Cuma: ${echoes[0]!.mine ? 'yankın' : `@${echoes[0]!.handle}`} ${asked} sorudan ${answered} tanesine cevap verdi`,
            )
          : t(
              `Friday: ${echoes.length} echoes answered ${answered} of ${asked}`,
              `Cuma: ${echoes.length} yankı ${asked} sorudan ${answered} tanesine cevap verdi`,
            ),
    lines,
  });
}
/** Who gets the page that has just closed: whoever runs the team, and whoever lends an echo in it. A server that slept through Friday has until Sunday. */
export async function fridayMail(c: Ctx): Promise<{ user: string; org: string; week: string }[]> {
  const now = c.now(),
    out: { user: string; org: string; week: string }[] = [];
  for (const o of await c.db.all(
    sql`select o.id, w.tz from orgs o join users w on w.id = o.owner where exists (select 1 from loans l where l.org_id = o.id and l.status <> 'ended')`,
  )) {
    const tz = (o.tz as string) || 'UTC';
    const closed = pageNamed(add(pageOf(now, tz).id, -7), tz);
    if (now - closed.to >= 2 * DAY) continue;
    const people = await c.db.all(
      sql`select m.user_id, u.settings from org_members m join users u on u.id = m.user_id where m.org_id = ${o.id} and u.email is not null and (m.role = 'admin' or exists (select 1 from loans l where l.user_id = m.user_id and l.org_id = m.org_id and l.status <> 'ended' and l.made_at < ${iso(closed.to)})) and exists (select 1 from loans l where l.org_id = m.org_id and l.status <> 'ended' and l.made_at < ${iso(closed.to)})`,
    );
    for (const p of people)
      if ((p.settings?.digest ?? 'daily') !== 'off')
        out.push({ user: p.user_id, org: o.id, week: closed.id });
  }
  return out;
}
