import Connect, { type Where } from '@/components/Connect';
import { Copy } from '@/components/Copy';
import { sayIn, type Lang } from '@/lib/say';
import b from './Sections.module.css';
import s from './Agent.module.css';

/** The same echo, beside an agent at work. What the village can and cannot teach it is said here, not in small print. */
export default function Agent({ lang, where }: { lang: Lang; where: Where }) {
  const t = sayIn(lang);
  return (
    <section className={b.band} id="agent" aria-labelledby="agent-title">
      <div className={b.two}>
        <div>
          <h2 id="agent-title">{t('Then it goes to work.', 'Sonra işe koyulur.')}</h2>
          <p className={b.lead}>
            {t(
              'At every fork, your agent asks your echo first. When it isn’t sure, it asks you.',
              'Her yol ayrımında ajanın önce yankına sorar. Yankın emin değilse sana.',
            )}
          </p>
        </div>
        <div className={s.wire}>
          <Connect lang={lang} where={where} />
          <p>
            {t(
              'What did your agent do without asking? One command counts it.',
              'Ajanın sormadan neler yaptı? Tek komut sayar.',
            )}
          </p>
          <Copy lang={lang} quiet text={where.local ? 'forenod lookback' : 'npx forenod lookback'} />
        </div>
      </div>
      <p className={`${b.verdict} ${s.honest}`}>
        {t(
          'Does how you play say how you work? We are testing it. Until it does, it is used for nothing.',
          'Nasıl oynadığın, nasıl çalıştığını söylüyor mu? Deniyoruz. Söyleyene kadar hiçbir işte kullanılmaz.',
        )}
      </p>
    </section>
  );
}
