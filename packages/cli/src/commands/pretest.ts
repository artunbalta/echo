import { createHash } from 'node:crypto';
import {
  LEAST,
  TEN,
  TOGETHER,
  pretest,
  together,
  type Part,
  type Pretest,
  type TestRow,
  type Total,
} from '@forenod/game';
import { openLine, ownOf, packLine } from '@forenod/taxonomy/line.ts';
import { REVIEW_RULES, type Learnt } from '@forenod/taxonomy/reviews.ts';
import { bold, dim, lang, say, t, table, warn, type yes } from '../ui.ts';

/**
 * The free test, before anybody pays for anything: would the echo have known what somebody asked for in their newer reviews, from their
 * older ones? (packages/game, pretest.ts.) It runs on their own computer, needs no account, keeps nothing and sends nothing.
 *
 * Several people can have a total. Each prints a line after a yes of their own, and somebody adds the lines up. The total is of three
 * people or more, and it never says what one of them had. The line itself can be read by whoever gets it, and that is said before it is made.
 */
const num = (n: number): string => n.toLocaleString(lang() === 'tr' ? 'tr-TR' : 'en-GB');
const dayOf = (at: string): string =>
  new Intl.DateTimeFormat(lang() === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(at));
const of100 = (x: number): number => Math.round(100 * x);
export const testRows = (all: Learnt[]): TestRow[] =>
  all.map((x) => ({
    id: x.from,
    key: createHash('sha256').update(`github:${x.from}`).digest('hex').slice(0, 24),
    kind: x.kind,
    way: x.way,
    at: new Date(x.at).toISOString(),
    change: x.change ?? `${x.project}\n${x.on}`,
  }));
/** Right in a hundred, for the echo and for the two that do not know the person. */
const three = (right: { echo: number; usual: number; people: number }, many: boolean): void => {
  const row = (n: number, what: string) => [bold(String(of100(n))), what];
  table([
    [dim(t('right in 100', '100’de doğru')), ''],
    row(right.echo, many ? t('their echoes', 'yankıları') : t('your echo', 'yankın')),
    row(
      right.usual,
      many
        ? t('always what each had asked for the most', 'hep her birinin en çok istediğini söyleyen')
        : t('always what you had asked for the most so far', 'hep o güne kadar en çok istediğini söyleyen'),
    ),
    row(
      right.people,
      t(
        'always what reviewers in general ask for more',
        'hep inceleyenlerin genelde daha çok istediğini söyleyen',
      ),
    ),
    ['50', t('a coin', 'yazı tura')],
  ]);
};
/** Two places after the point say more than was measured, so it is whole points. */
const points = (x: number): string => {
  const n = of100(x);
  return `${n < 0 ? '−' : ''}${Math.abs(n)}`;
};
const between = (ci: readonly [number, number]): string =>
  t(
    `the truth is somewhere between ${points(ci[0])} and ${points(ci[1])}, 95 times in 100`,
    `gerçek fark 100’de 95 ihtimalle ${points(ci[0])} ile ${points(ci[1])} arasında`,
  );
function judged(r: Pretest | Total, many: boolean): void {
  const l = r.lead!,
    by = Math.abs(of100(l.by));
  const ahead = t(
    `${many ? 'The echoes were' : 'The echo was'} ${by} points ${r.say === 'worse' ? 'worse' : 'better'} than going by what reviewers in general ask for.`,
    `${many ? 'Yankılar' : 'Yankı'}, inceleyenlerin genelde ne istediğine bakmaktan ${by} puan ${r.say === 'worse' ? 'kötüydü' : 'iyiydi'}.`,
  );
  if (r.say === 'better')
    say(
      `${bold(ahead)} ${t(`Luck does not explain it: ${between(l.ci)}.`, `Şansla açıklanmaz: ${between(l.ci)}.`)}`,
    );
  else if (r.say === 'worse')
    say(
      `${bold(ahead)} ${t(`On this past it would not have helped: ${between(l.ci)}.`, `Bu geçmişte işe yaramazdı: ${between(l.ci)}.`)}`,
    );
  else {
    say(
      `${bold(t('This cannot be told from luck.', 'Bu, şanstan ayırt edilemiyor.'))} ${t(
        `The difference was ${points(l.by)} points, and ${between(l.ci)}.`,
        `Fark ${points(l.by)} puandı ve ${between(l.ci)}.`,
      )}`,
    );
    if (r.need)
      say(
        many
          ? t(
              `To see a lead of ten points takes about ${num(r.need)} people.`,
              `On puanlık bir farkı görmek için yaklaşık ${num(r.need)} kişi gerekir.`,
            )
          : t(
              `To see a lead of ten points takes about ${num(r.need)} guesses, and there are ${num(r.guesses)}.`,
              `On puanlık bir farkı görmek için yaklaşık ${num(r.need)} tahmin gerekir, burada ${num(r.guesses)} var.`,
            ),
      );
    else if (l.ci[1] < TEN)
      say(
        t('If there is a lead at all, it is less than ten points.', 'Bir fark varsa bile on puandan azdır.'),
      );
  }
  // somebody's commonest ask is the plainest thing one can know about them: an echo that only matches it is not worth much
  if (r.say === 'better' && !(r.over!.ci[0] > 0))
    say(
      t(
        'It was not told apart from always saying what was asked for the most. That much could be had by counting.',
        'Hep en çok istenenin söylenmesinden ise ayırt edilemedi. O kadarı saymakla da bulunur.',
      ),
    );
}
export interface Source {
  learnt: Learnt[];
  /** remarks that were read */ remarks: number;
  since: string;
}
export async function test(
  s: Source,
  o: {
    group: boolean;
    live: boolean;
    ask: typeof yes;
    each?: (done: number, of: number) => void;
    done?: () => void;
  },
): Promise<number> {
  say(
    t(
      'Guessing your newer reviews from your older ones. It runs here, with your own gh. Nothing is kept and nothing is sent.',
      'Yeni incelemelerin eskilerinden tahmin ediliyor. Burada, kendi gh’nla çalışır. Hiçbir şey saklanmaz, hiçbir şey gönderilmez.',
    ),
  );
  say();
  const rows = testRows(s.learnt);
  const r = pretest(rows, o.each);
  o.done?.();
  table([
    [
      bold(num(s.remarks)),
      t(`remarks of yours read, since ${s.since}`, `yazdığın not okundu, ${s.since} gününden beri`),
    ],
    [
      bold(num(r.asks)),
      t('of them asked for something these rules know', 'tanesi bu kuralların bildiği bir şey istiyordu'),
    ],
    ...(r.right
      ? [
          [
            bold(num(r.first)),
            t('the oldest, were only learnt from', 'tanesinden, en eskilerinden, yalnız öğrenildi'),
          ],
          [
            bold(num(r.guesses)),
            t(
              `were guessed, on ${num(r.changes)} changes since ${dayOf(r.from!)}`,
              `tanesi tahmin edildi: ${dayOf(r.from!)} gününden beri ${num(r.changes)} değişiklikte`,
            ),
          ],
        ]
      : []),
  ]);
  say();
  if (!r.right) {
    // so many of their remarks ask for something; and for somebody with none, so many do among reviewers in general
    const share = r.asks && s.remarks ? r.asks / s.remarks : 604 / 3467;
    say(
      bold(t('Too few to say.', 'Bir şey söylemek için çok az.')) +
        ' ' +
        t(
          `It needs ${LEAST.first} asks to learn from, and ${LEAST.guesses} more to guess, on ${LEAST.changes} changes or more. ${
            r.need
              ? `${num(r.need)} are missing, or some ${num(Math.ceil(r.need / share))} more remarks${r.asks ? ' of the kind you write' : ''}.`
              : 'Yours were on too few changes.'
          }`,
          `Öğrenmek için ${LEAST.first}, tahmin için ${LEAST.guesses} istek daha gerekir, en az ${LEAST.changes} değişiklikte. ${
            r.need
              ? `${num(r.need)} tane eksik, bu da ${r.asks ? 'senin yazdıklarından ' : ''}${num(Math.ceil(r.need / share))} not kadar eder.`
              : 'Seninkiler çok az değişiklikteydi.'
          }`,
        ),
    );
    say(dim(t('--since 3y looks further back.', '--since 3y daha geriye bakar.')));
    if (o.group)
      say(
        t(
          'There is no score, so there is no line for the group.',
          'Puan yok, o yüzden grup için satır da yok.',
        ),
      );
    return 0;
  }
  say(
    t(
      'Each time: which did you ask for, this or something else reviewers ask for? Every guess leans only on what you had said before that change.',
      'Her seferinde: bunu mu istedin, yoksa inceleyenlerin istediği başka bir şeyi mi? Her tahmin yalnız o değişiklikten önce söylediklerine bakar.',
    ),
  );
  say();
  three(r.right, false);
  say();
  judged(r, false);
  say();
  say(
    dim(
      t(
        'This is about the past, and it promises nothing. Some of it may be the habits of your projects and not your own. Whether you held a change or let it in is not scored: nobody has counted how people in general do.',
        'Bu geçmişe ait, bir şey vaat etmez. Bir kısmı senin değil, projelerinin alışkanlığı olabilir. Bir değişikliği beklettiğin ya da geçirdiğin puana girmez: insanların genelde ne yaptığını kimse saymadı.',
      ),
    ),
  );
  if (!o.group) return 0;
  say();
  if (!o.live) {
    say(
      t(
        'The line for your group is only made after a yes in a terminal, and --yes does not count as one.',
        'Grubun için satır yalnız terminalde evet dersen yapılır, --yes bunun yerine geçmez.',
      ),
    );
    return 0;
  }
  say(
    t(
      'For a total with others, this makes one short line. It holds how many guesses there were and how many in 100 each of the three had right, and nothing else. The command that adds the lines up never shows one person’s. But whoever you give yours to could read it out of the line if they tried.',
      'Başkalarıyla bir toplam için kısa bir satır yapar. İçinde kaç tahmin olduğu ve üçünün 100’de kaçını bildiği yazar, başka bir şey yok. Satırları toplayan komut kimseninkini tek başına göstermez. Ama satırını verdiğin kişi uğraşırsa seninkini oradan okuyabilir.',
    ),
  );
  if (!(await o.ask(t('Make the line?', 'Satır yapılsın mı?'), { dflt: false }))) {
    say(t('No line was made.', 'Satır yapılmadı.'));
    return 0;
  }
  say();
  say(lineOf(r, rows));
  say();
  say(
    dim(
      t(
        `It is in no file. Give it to whoever adds them up: forenod learn --add <line> <line> …, for ${TOGETHER} people or more.`,
        `Hiçbir dosyaya yazılmadı. Toplayacak kişiye ver: forenod learn --add <satır> <satır> …, ${TOGETHER} kişi ve fazlası için.`,
      ),
    ),
  );
  return 0;
}
/** The same past gives the same line, so one that is handed in twice is known. In whole hundredths: a line should say no more than it must. */
export const lineOf = (r: Pretest, rows: TestRow[]): string =>
  packLine(
    'test',
    REVIEW_RULES,
    ownOf(
      rows
        .map((x) => x.key)
        .sort()
        .join(),
    ),
    [r.guesses, of100(r.right!.echo), of100(r.right!.usual), of100(r.right!.people)],
  );
export function partOf(line: string): { own: string; part: Part; rules: number } | null {
  const l = openLine('test', line);
  if (!l || l.numbers.length !== 4) return null;
  const [guesses, echo, usual, people] = l.numbers as [number, number, number, number];
  if (guesses < LEAST.guesses || guesses > 100_000 || echo > 100 || usual > 100 || people > 100) return null;
  const n = guesses / 100;
  return {
    own: `${l.own}.${l.numbers.join('.')}`,
    rules: l.rules,
    part: { guesses, echo: echo * n, usual: usual * n, people: people * n },
  };
}
export function add(lines: string[]): number {
  if (!lines.length) {
    say(
      t(
        'forenod learn --add <line> <line> … adds up what several people’s tests came to. Each makes their own line: forenod learn github --test --group',
        'forenod learn --add <satır> <satır> … birkaç kişinin denemesini toplar. Herkes kendi satırını yapar: forenod learn github --test --group',
      ),
    );
    return 1;
  }
  const seen = new Map<string, Part>();
  let twice = 0;
  for (const [i, l] of lines.entries()) {
    const p = partOf(l);
    if (!p || p.rules !== REVIEW_RULES) {
      warn(
        p
          ? t(
              `Line ${i + 1} was counted by another version of these rules, so it cannot be added to the others. Have it made again.`,
              `${i + 1}. satır bu kuralların başka bir sürümüyle sayılmış, ötekilerle toplanamaz. Yeniden yapılsın.`,
            )
          : t(
              `Line ${i + 1} is not whole. Ask for it again.`,
              `${i + 1}. satır eksik ya da bozuk. Yeniden iste.`,
            ),
      );
      return 1;
    }
    if (seen.has(p.own)) twice++;
    seen.set(p.own, p.part);
  }
  if (twice)
    say(
      dim(
        t(
          `${num(twice)} came twice, and ${twice === 1 ? 'was' : 'were'} counted once.`,
          `${num(twice)} satır iki kez geldi, bir kez sayıldı.`,
        ),
      ),
    );
  const r = together([...seen.values()]);
  if (!r.right) {
    say(
      t(
        `A total is of ${TOGETHER} people or more, and here there ${r.people === 1 ? 'is 1' : `are ${r.people}`}. With two, each could take their own off it and be left with the other’s.`,
        `Toplam en az ${TOGETHER} kişiyle olur, burada ${r.people} var. İki kişi olsa herkes kendininkini çıkarıp ötekininkini bulurdu.`,
      ),
    );
    return 1;
  }
  say(
    t(
      `${bold(num(r.people))} people, ${num(r.guesses)} guesses. Each of them counts the same, however much they have reviewed.`,
      `${bold(num(r.people))} kişi, ${num(r.guesses)} tahmin. Ne kadar inceleme yaptığına bakılmadan herkes eşit sayılır.`,
    ),
  );
  say();
  three(r.right, true);
  say();
  judged(r, true);
  say();
  say(
    dim(
      t(
        'What one person had is not shown here. It is worked out on this computer, and nothing is sent.',
        'Burada kimsenin tek başına ne aldığı gösterilmez. Hesap bu bilgisayarda yapılır, hiçbir şey gönderilmez.',
      ),
    ),
  );
  return 0;
}
