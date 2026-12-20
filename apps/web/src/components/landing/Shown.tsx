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
  const t = sayIn(lang), { whose, better, echo, night } = shown as Measured;
  const rows: [string, string][] = [
    [
      t(`${whose.right} of ${whose.people}`, `${whose.people}’ta ${whose.right}`),
      t(
        `It watched somebody for ${whose.minutes} minutes. The next day it picked them out of ${whose.among}. By luck it would have been ${whose.luck}.`,
        `Birini ${whose.minutes} dakika izledi. Ertesi gün onu ${whose.among} kişinin arasından seçti. Şansla ${whose.luck} olurdu.`,
      ),
    ],
    [
      t(`${better.of} of ${better.people}`, `${better.people}’ta ${better.of}`),
      t(
        'On that second day, where they changed what they were doing, its guess was closer than one made from people in general.',
        'O ikinci gün, yaptıklarını değiştirdikleri anlarda tahmini, insanlar geneline bakandan daha yakındı.',
      ),
    ],
    ...(echo
      ? [
          [
            t(`${echo.of} in 100`, `100’de ${echo.of}`),
            t(
              `Its echo then walked on alone. Beside the echo of somebody else, theirs was the one that moved more like them. By luck 50; their own two days, ${echo.themselves}.`,
              `Sonra yankısı tek başına yürüdü. Başka birinin yankısıyla yan yana konunca, ona daha çok benzeyen kendi yankısıydı. Şansla 50; kişinin kendi iki günü ${echo.themselves}.`,
            ),
          ] as [string, string],
        ]
      : []),
    ...(night
      ? [
          [
            `${night.before} → ${night.after}`,
            t(
              'Seconds an hour an echo is stuck somewhere, before and after a night of practice in villages it had never seen. It was still told apart from the others.',
              'Yankının saatte kaç saniye takılı kaldığı; hiç görmediği köylerde bir gece çalışmadan önce ve sonra. Yine ötekilerden ayırt ediliyordu.',
            ),
          ] as [string, string],
        ]
      : []),
  ];
  const not = [
    [
      t('Anybody real.', 'Gerçek biri.'),
      t(
        'Nobody has been measured yet. The first ten are next, and what comes out will stand here, whatever it is.',
        'Henüz kimse ölçülmedi. Sırada ilk on kişi var; ne çıkarsa çıksın burada yazacak.',
      ),
    ],
    [
      t('That play says something about work.', 'Oyunun iş hakkında bir şey söylediği.'),
      t(
        'We think it may. It is tested sealed, shown to nobody, and used for nothing until it holds.',
        'Söyleyebileceğini düşünüyoruz. Mühürlü deneniyor; doğru çıkana kadar kimseye gösterilmiyor, hiçbir işte kullanılmıyor.',
      ),
    ],
    [
      t('That it knows all of you.', 'Seni bütünüyle bildiği.'),
      t(
        'The space has no last dimension. What it knows of you in it is only as much as you have shown.',
        'Uzayın son boyutu yok. Orada senin hakkında bildiği, ancak gösterdiğin kadar.',
      ),
    ],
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
            {not.map(([head, body]) => (
              <li key={head}>
                <b>{head}</b>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
