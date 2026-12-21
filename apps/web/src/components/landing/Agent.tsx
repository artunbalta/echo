import Link from 'next/link';
import Connect, { type Where } from '@/components/Connect';
import { Copy } from '@/components/Copy';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import { sayIn, type Lang } from '@/lib/say';
import b from './Sections.module.css';
import s from './Agent.module.css';

/**
 * The way through, in four steps one can do: play, it starts learning you, connect your agent, keep playing. What the
 * village can and cannot teach the agent is said here, not in small print.
 */
export default function Agent({ lang, where }: { lang: Lang; where: Where }) {
  const t = sayIn(lang);
  return (
    <section className={b.band} id="agent" aria-labelledby="agent-title">
      <div className={b.two}>
        <div>
          <h2 id="agent-title">{t('Then it goes to work.', 'Sonra işe koyulur.')}</h2>
          <ol className={s.path}>
            <li>
              <b>{t('Play.', 'Oyna.')}</b>
              <span>
                <Link href={OPEN_VILLAGE_PATH} prefetch={false}>
                  {t('The world', 'Dünya')}
                </Link>
                {t(', or ', ' ya da ')}
                <Link href="/games" prefetch={false}>
                  {t('a game', 'bir oyun')}
                </Link>
                .
              </span>
            </li>
            <li>
              <b>{t('Thirty seconds.', 'Otuz saniye.')}</b>
              <span>{t('It starts learning you.', 'Seni öğrenmeye başlar.')}</span>
            </li>
            <li>
              <b>{t('Connect your agent.', 'Ajanını bağla.')}</b>
              <span>{t('At a fork it asks your echo first.', 'Yol ayrımında önce yankına sorar.')}</span>
            </li>
            <li>
              <b>{t('Keep playing.', 'Oynamaya devam et.')}</b>
              <span>{t('It keeps learning you.', 'Seni öğrenmeye devam eder.')}</span>
            </li>
          </ol>
          <p className={`${b.verdict} ${s.honest}`}>
            {t(
              'Does how you play say how you work? We are testing it. Until it does, it is used for nothing.',
              'Nasıl oynadığın, nasıl çalıştığını söylüyor mu? Deniyoruz. Söyleyene kadar hiçbir işte kullanılmaz.',
            )}
          </p>
        </div>
        <div className={s.wire}>
          <p className={s.step}>{t('Step three, here:', 'Üçüncü adım, burada:')}</p>
          <Connect lang={lang} where={where} />
          <p>
            {t(
              'What did your agent do without asking? One command counts it.',
              'Ajanın sormadan neler yaptı? Tek komut sayar.',
            )}
          </p>
          <Copy lang={lang} quiet text="npx forenod lookback" />
        </div>
      </div>
    </section>
  );
}
