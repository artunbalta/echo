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
              'Connect Claude Code, Codex or Cursor, and your echo sits beside it. Where it could go two ways, it asks which one you would take. Where your echo isn’t sure, it asks you.',
              'Claude Code’u, Codex’i ya da Cursor’ı bağla; yankın yanına oturur. Yol ikiye ayrılınca senin hangisini seçeceğini ona sorar. Yankın emin değilse sana sorar.',
            )}
          </p>
        </div>
        <div className={s.wire}>
          <Connect lang={lang} where={where} />
          <p>
            {t('Before you connect anything: what did your agent do without asking? One command counts it, here, on your computer.', 'Hiçbir şeyi bağlamadan önce: ajanın sormadan neler yaptı? Tek komut bunu sayar, burada, kendi bilgisayarında.')}
          </p>
          <Copy lang={lang} quiet text={where.local ? 'forenod lookback' : 'npx forenod lookback'} />
        </div>
      </div>
      <p className={`${b.verdict} ${s.honest}`}>
        {t(
          'The village teaches it how you move. Your answers teach it how you decide. Whether the first says anything about the second, we are testing. Until it does, it is used for nothing.',
          'Köy ona nasıl hareket ettiğini öğretir. Nasıl karar verdiğini cevapların öğretir. Birincisi ikincisi hakkında bir şey söylüyor mu, deniyoruz. Söylediği görülene kadar hiçbir işte kullanılmaz.',
        )}
      </p>
    </section>
  );
}
