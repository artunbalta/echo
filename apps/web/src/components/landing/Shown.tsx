import { sayIn, type Lang } from '@/lib/say';
import shown from '@/lib/brain/shown.json';
import b from './Sections.module.css';
import s from './Shown.module.css';

interface Measured {
  net: string;
  whose: { people: number; right: number; among: number; minutes: number; luck: number };
  better: { people: number; of: number };
  echo: { people: number; of: number; themselves: number } | null;
  night: { before: number; after: number } | null;
}

/** What has been measured, on whom, and what has not. The numbers are put in shown.json by a script from the runs themselves. */
export default function Shown({ lang }: { lang: Lang }) {
  const t = sayIn(lang),
    { whose, better, echo, night } = shown as Measured;
  const rows: [string, string][] = [
    [
      t(`${whose.right} of ${whose.people}`, `${whose.people}’ta ${whose.right}`),
      t(
        `Watched ${whose.minutes} minutes one day, picked out among ${whose.among} the next. Luck: ${whose.luck}.`,
        `Bir gün ${whose.minutes} dakika izledi, ertesi gün ${whose.among} kişinin arasından seçti. Şansla: ${whose.luck}.`,
      ),
    ],
    [
      t(`${better.of} of ${better.people}`, `${better.people}’ta ${better.of}`),
      t(
        'Closer than “people in general” where they changed course.',
        'Yön değiştirdikleri anlarda “insanlar genelde”den yakındı.',
      ),
    ],
    ...(echo
      ? [
          [
            t(`${echo.of} in 100`, `100’de ${echo.of}`),
            t(
              `Its echo walked more like them than somebody else’s. Luck: 50.`,
              `Yankısı, başkasınınkinden çok ona benzedi. Şansla: 50.`,
            ),
          ] as [string, string],
        ]
      : []),
    ...(night
      ? [
          [
            `${night.before} → ${night.after}`,
            t(
              'Seconds stuck an hour, before and after a night of practice.',
              'Saatte takılı kalınan saniye; bir gece çalışmadan önce ve sonra.',
            ),
          ] as [string, string],
        ]
      : []),
  ];
  const not = [
    t('On anybody real.', 'Gerçek biri üzerinde.'),
    t('That play says how you work.', 'Oyunun, nasıl çalıştığını söylediği.'),
    t('That it knows all of you.', 'Seni bütünüyle bildiği.'),
  ];
  return (
    <section className={b.band} id="shown" aria-labelledby="shown-title">
      <h2 id="shown-title">{t('What is shown, and what isn’t.', 'Ne gösterildi, ne gösterilmedi.')}</h2>
      <div className={s.both}>
        <div>
          <h3>{t('Measured, on people we invented', 'Ölçüldü, uydurduğumuz kişilerde')}</h3>
          <dl>
            {rows.map(([n, what]) => (
              <div key={n + what}>
                <dt>{n}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3>{t('Not shown yet', 'Henüz gösterilmedi')}</h3>
          <ul>
            {not.map((head) => (
              <li key={head}>
                <b>{head}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
