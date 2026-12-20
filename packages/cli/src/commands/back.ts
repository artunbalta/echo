import { apart } from '@forenod/model';
import type { ReviewIn } from '@forenod/taxonomy/reviews.ts';
import { bold, dim, lang, say, t, table } from '../ui.ts';
import { PAGES, asker, badSince, noAnswer, num, read, sinceOf, theirGh, unread, type Gh } from './learn.ts';
import type { Flags } from './index.ts';

/**
 * Do fewer changes go back than before? A team's trial is held to two tests (docs/TEAMS.md), and this is the half of the second that no
 * page of ours can count, because the reviews are on GitHub: `forenod lookback github --since <the day the echo began to answer>`.
 *
 * Their own `gh` is asked only when they looked at a change and what they did with it: no words, no titles, no names. The days since are
 * laid beside as many days before. It needs no account, keeps nothing and sends nothing.
 */
/** All that they say within an hour of their first word on a change is one look at it. */
const LOOK = 3_600_000;
/** With fewer changes on either side there is nothing to compare. */
export const LEAST = 20;
/** What a trial is held to: a fifth fewer. */
export const FEWER = 0.2;

/** A push after an approval dismisses it in many repositories. Left out, they would be missing from the older days and not from the newer. */
export const TIMES = `query($q: String!, $me: String!, $after: String) {
  search(query: $q, type: ISSUE, first: 25, after: $after) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes { ... on PullRequest {
      number
      repository { nameWithOwner }
      reviews(author: $me, first: 20) { totalCount nodes { id state submittedAt } }
      timelineItems(itemTypes: [REVIEW_DISMISSED_EVENT], first: 50) {
        nodes { ... on ReviewDismissedEvent { previousReviewState review { id } } }
      }
    } }
  }
}`;

export interface Side {
  /** changes they had their first look at in these days */ changes: number;
  /** went back at that look: they asked for changes */ asked: number;
  /** or said something, and did not let it in */ held: number;
  through: number;
  /** what they said was dismissed later, and GitHub did not tell what it was */ unknown: number;
}
/**
 * The first look at each change, and not how often it went back in all: a change of yesterday has had no time to go back a second time,
 * and one of last month has.
 */
export function side(reviews: Pick<ReviewIn, 'state' | 'at' | 'change'>[], from: number, to: number): Side {
  const by = new Map<string, { at: number; state: string }[]>();
  for (const r of reviews) {
    const all = by.get(r.change ?? '') ?? [];
    all.push({ at: Date.parse(r.at), state: r.state });
    by.set(r.change ?? '', all);
  }
  const s: Side = { changes: 0, asked: 0, held: 0, through: 0, unknown: 0 };
  for (const all of by.values()) {
    const first = Math.min(...all.map((x) => x.at));
    if (first < from || first >= to) continue;
    const look = all.filter((x) => x.at <= first + LOOK).map((x) => x.state);
    const how = look.includes('CHANGES_REQUESTED')
      ? 'asked'
      : look.includes('APPROVED')
        ? 'through'
        : look.includes('COMMENTED')
          ? 'held'
          : 'unknown';
    s[how]++;
    if (how !== 'unknown') s.changes++;
  }
  return s;
}
const day = (at: number): string =>
  new Intl.DateTimeFormat(lang() === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' }).format(at);
const in100 = (k: number, n: number): number => Math.round((100 * k) / n);

export async function back(f: Flags = {}, o: { gh?: Gh; now?: number } = {}): Promise<number> {
  const gh = o.gh ?? theirGh,
    now = o.now ?? Date.now();
  const from = sinceOf(typeof f.since === 'string' ? f.since : '30d', now);
  if (from === null) {
    badSince();
    return 1;
  }
  const who = asker(f, gh);
  if (!who) return 1;
  const start = from - (now - from);
  const tty = !!process.stdout.isTTY;
  const got = read(gh, { ...who, since: start, query: TIMES, whole: true }, (n, of) => {
    if (tty) process.stdout.write(`\r${dim(`${num(n)} / ${num(of)}`)} `);
  });
  if (tty) process.stdout.write('\r\x1b[K');
  if (!got) {
    noAnswer();
    return 1;
  }
  const a = side(got.reviews, start, from),
    b = side(got.reviews, from, now + 1);
  const back = [a.asked + a.held, b.asked + b.held] as const;
  say(
    t(
      `Counted here, with your own gh, signed in as ${bold(who.me)}. Nothing is kept and nothing is sent.`,
      `Burada, kendi gh’nla, ${bold(who.me)} olarak sayıldı. Hiçbir şey saklanmaz, hiçbir şey gönderilmez.`,
    ),
  );
  say();
  const of = (k: number, n: number): string =>
    `${num(k)}${n ? dim(t(` (${in100(k, n)} in 100)`, ` (100’de ${in100(k, n)})`)) : ''}`;
  table([
    [
      '',
      dim(t(`${day(start)} to ${day(from)}`, `${day(start)} – ${day(from)}`)),
      dim(t(`since ${day(from)}`, `${day(from)} – bugün`)),
    ],
    [
      t('changes you looked at for the first time', 'ilk kez baktığın değişiklik'),
      num(a.changes),
      num(b.changes),
    ],
    [
      bold(t('went back at that look', 'o bakışta geri dönen')),
      of(back[0], a.changes),
      of(back[1], b.changes),
    ],
    [dim(t('  you asked for changes', '  değişiklik istedin')), num(a.asked), num(b.asked)],
    [
      dim(t('  you said something and did not let it in', '  bir şey söyledin, geçirmedin')),
      num(a.held),
      num(b.held),
    ],
    [t('went through', 'geçen'), of(a.through, a.changes), of(b.through, b.changes)],
  ]);
  if (a.unknown + b.unknown)
    say(
      dim(
        t(
          `  ${num(a.unknown + b.unknown)} more are left out: what you said was dismissed later, and GitHub does not tell what it was.`,
          `  ${num(a.unknown + b.unknown)} tanesi dışarıda: dediğin sonradan düşürülmüş, GitHub ne olduğunu söylemiyor.`,
        ),
      ),
    );
  // past the twentieth time on one change nothing is missed here, so only whole changes that were not listed count as missing
  if (got.cut || got.known > got.changes) unread({ ...got, unread: 0 });
  say();
  if (got.cut || (got.known > got.changes && got.changes >= PAGES * 25)) {
    // what is missing is the oldest, and that is one side of the two
    say(
      `${bold(t('Nothing is compared.', 'Karşılaştırılmadı.'))} ${t(
        'What is missing is missing from the days before.',
        'Eksik olan, önceki günlerden eksik.',
      )}`,
    );
    return 0;
  }
  const d = apart(back[0], a.changes, back[1], b.changes);
  if (!d || a.changes < LEAST || b.changes < LEAST) {
    say(
      `${bold(t('Too few to compare.', 'Karşılaştırmak için çok az.'))} ${t(
        `It takes ${LEAST} changes on each side. An earlier day makes both sides longer.`,
        `Her iki yanda ${LEAST} değişiklik gerekir. Daha erken bir gün iki yanı da uzatır.`,
      )}`,
    );
    return 0;
  }
  if (!back[0]) {
    say(
      t(
        'Nothing went back in the days before, so there was nothing to bring down.',
        'Önceki günlerde geri dönen olmamış, azalacak bir şey yoktu.',
      ),
    );
    return 0;
  }
  const fall = 1 - (back[1] * a.changes) / (back[0] * b.changes),
    // 19.6 is not 20, and a whole fifth is one even where a computer makes 0.19999 of it: what is shown is what is judged
    pc = fall > 0 ? Math.floor(100 * fall + 1e-9) : Math.round(-100 * fall),
    then = in100(back[0], a.changes),
    nowIn = in100(back[1], b.changes);
  const by = (x: number): string => {
    const n = Math.round(Math.abs(x) * 100);
    return x < 0 ? t(`${n} fewer`, `${n} az`) : t(`${n} more`, `${n} fazla`);
  };
  const luck = d.ci[0] <= 0 && d.ci[1] >= 0;
  say(
    bold(
      !pc
        ? t(
            `As many went back as before: ${nowIn} of every 100.`,
            `Eskisi kadar geri döndü: 100 değişiklikte ${nowIn}.`,
          )
        : fall > 0
          ? t(
              `${pc}% fewer went back: ${nowIn} of every 100, and ${then} before.`,
              `Geri dönen %${pc} azaldı: 100 değişiklikte ${nowIn}, önce ${then}.`,
            )
          : t(
              `${pc}% more went back: ${nowIn} of every 100, and ${then} before.`,
              `Geri dönen %${pc} arttı: 100 değişiklikte ${nowIn}, önce ${then}.`,
            ),
    ),
  );
  const range = t(
    `of every 100, the real difference lies between ${by(d.ci[0])} and ${by(d.ci[1])}.`,
    `gerçek fark 100 değişiklikte ${by(d.ci[0])} ile ${by(d.ci[1])} arasında.`,
  );
  say(
    luck
      ? t(`Luck could explain it: ${range}`, `Bunu şans da açıklayabilir: ${range}`)
      : t(`Luck does not explain it: ${range}`, `Şans bunu açıklamıyor: ${range}`),
  );
  const bar = Math.round(FEWER * 100);
  say(
    `${t(`A trial is held to ${bar}% fewer.`, `Bir denemenin sınavı %${bar} daha az.`)} ${
      fall < 0 || pc < bar
        ? t('This is not enough.', 'Bu yetmiyor.')
        : luck
          ? t(
              'The count is enough, and there are too few changes to be sure of it.',
              'Sayı yetiyor, ama emin olmak için değişiklik az.',
            )
          : t('This is enough.', 'Bu yetiyor.')
    }`,
  );
  say();
  say(
    dim(
      t(
        'The range holds 95 times in 100. This says how many went back and not why: other work, other people and a holiday change it too. Who wrote the changes was not asked for. It is about the changes, and not about you.',
        'Aralık 100’de 95 kez tutar. Bu, kaçının geri döndüğünü söyler, nedenini değil: başka iş, başka insanlar, bir tatil de değiştirir. Değişiklikleri kimin yazdığı sorulmadı. Bu değişiklikler hakkında, senin hakkında değil.',
      ),
    ),
  );
  return 0;
}
