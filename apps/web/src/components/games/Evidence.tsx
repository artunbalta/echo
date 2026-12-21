import { sayIn, type Lang } from '@/lib/say';
import facts from './evidence.json';
import b from '@/components/landing/Sections.module.css';
import s from './Evidence.module.css';

const RESULTS = 'https://github.com/artunbalta/echo/blob/main/research/deeds/RESULTS-FINGERPRINT.md';

/**
 * Why the games are made of tasks: on 150 real people, retested about four months later, what they did in the lab
 * versions found most of them again among all 150, and more than five traits did. The numbers come from the registered
 * analysis (research/deeds/RESULTS-FINGERPRINT.md); a test holds evidence.json to its result file. They are the lab
 * tasks', never the games': the band says so.
 */
export default function Evidence({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  const [deeds, games, five] = facts.rows;
  const rows: { n: number; what: string }[] = [
    { n: deeds.found, what: t(`${deeds.tasks} lab tasks`, `${deeds.tasks} laboratuvar görevi`) },
    { n: games.found, what: t('The ten these games are made from', 'Bu oyunların yapıldığı on görev') },
    { n: five.found, what: t('Five personality traits', 'Beş kişilik özelliği') },
    { n: 1, what: t('Luck', 'Şans') },
  ];
  return (
    <section className={`${b.band} ${s.band}`} aria-labelledby="evidence-title" data-evidence>
      <h2 id="evidence-title">{t('What you do tells you apart.', 'Yaptıkların seni tanıtır.')}</h2>
      <p className={s.lead}>
        {t(
          `${facts.people} people did the lab versions twice, four months apart. Each was then looked for among all ${facts.people}, from the second time alone. Found:`,
          `${facts.people} kişi bu görevlerin laboratuvar hâllerini dört ay arayla iki kez yaptı. Sonra her biri, yalnızca ikinci seferinden, ${facts.people} kişinin arasında arandı. Bulunan:`,
        )}
      </p>
      <ol className={s.bars}>
        {rows.map((r) => (
          <li key={r.what}>
            <b>{r.n}</b>
            <div>
              <span className={s.what}>{r.what}</span>
              <span className={s.track} aria-hidden>
                <span style={{ width: `${(r.n / facts.people) * 100}%` }} />
              </span>
            </div>
          </li>
        ))}
      </ol>
      <p className={s.foot}>
        {t(
          `Among all ${facts.among} who did them the first time: ${deeds.foundAmongAll}, ${games.foundAmongAll} and ${five.foundAmongAll}. Not shown yet: that these two-minute games do the same. Data: the Self-Regulation Ontology (Eisenberg et al., 2019); our analysis was written down before it was run. `,
          `İlk seferi yapan ${facts.among} kişinin tümü arasında: ${deeds.foundAmongAll}, ${games.foundAmongAll} ve ${five.foundAmongAll}. Henüz gösterilmedi: iki dakikalık bu oyunların da aynısını yaptığı. Veri: Self-Regulation Ontology (Eisenberg ve ark., 2019); analizimiz çalıştırılmadan önce yazıya geçirildi. `,
        )}
        <a href={RESULTS}>{t('Everything it found', 'Bulduğu her şey')}</a>
      </p>
    </section>
  );
}
