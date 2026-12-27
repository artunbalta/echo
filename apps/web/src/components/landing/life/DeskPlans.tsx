import Link from 'next/link';
import { COMPANIES, DESK } from '@/lib/desk/plans';
import { usd } from '@/lib/money';
import { sayIn, type Lang } from '@/lib/say';
import { Arrow } from '@/components/Site';
import s from './Life.module.css';

/** What each plan holds, from the one list (`lib/desk/plans.ts`). */
export default function DeskPlans({ lang, title = true }: { lang: Lang; title?: boolean }) {
  const t = sayIn(lang), m = t('a month', 'ayda');
  return (
    <section className={s.part} id="plans">
      {title && <h2>{t('Start free.', 'Ücretsiz başla.')}</h2>}
      <div className={s.plans}>
        <section>
          <h3>{t('Free', 'Ücretsiz')}</h3><p className={s.price}><b>{usd(0, lang)}</b></p>
          <ul>
            <li>{t('Your card, your diary, your map', 'Ana kartın, günlüğün, haritan')}</li>
            <li>{t('Calendar and goals that write themselves', 'Kendiliğinden yazılan takvim ve hedefler')}</li>
            <li>{t(`Your ${DESK.free.worlds} likeliest lives; step into the first`, `En olası ${DESK.free.worlds} hayatın; birincisine girebilirsin`)}</li>
            <li>{t(`${DESK.free.credits} credits a month, about one telling a day`, `Ayda ${DESK.free.credits} kredi, günde bir anlatış kadar`)}</li>
          </ul>
          <Link className="btn plain" href="/start">{t('Start telling', 'Anlatmaya başla')} <Arrow /></Link>
        </section>
        <section>
          <h3>Pro</h3><p className={s.price}><b>{usd(DESK.pro.month, lang)}</b> <span>{m}</span></p>
          <ul>
            <li>{t('All twenty lives, and any of them to play', 'Yirmi hayatın hepsi, istediğine gir')}</li>
            <li>{t('Every road ten years on, in figures', 'Her yolun on yılı, sayılarıyla')}</li>
            <li>{t('It asks you the few things that matter', 'Önemli olan birkaç şeyi sana sorar')}</li>
            <li>{t('LinkedIn, calendar and note files', 'LinkedIn, takvim ve not dosyaların')}</li>
            <li>{t(`${DESK.pro.credits} credits a month`, `Ayda ${DESK.pro.credits} kredi`)}</li>
          </ul>
          <Link className="btn" href="/start">{t('Start free, move up later', 'Ücretsiz başla, sonra geç')} <Arrow /></Link>
          <p className="note">{t('Paying isn’t open yet. In Settings you can ask to be told.', 'Ödeme henüz açık değil. Ayarlardan haber isteyebilirsin.')}</p>
        </section>
        {COMPANIES && <section>
          <h3>{t('Company', 'Şirket')}</h3><p className={s.price}><b>{usd(DESK.company.month, lang)}</b> <span>{t('a person, a month', 'kişi başı, ayda')}</span></p>
          <ul>
            <li>{t('Everything in Pro, for everybody', 'Herkese Pro’nun hepsi')}</li>
            <li>{t('One memory for the company, with its departments and teams', 'Departmanları ve ekipleriyle tek bir şirket hafızası')}</li>
            <li>{t('Say “Ece”, and it knows you mean Ece in Finance', '“Ece” de, finanstaki Ece’den söz ettiğini bilsin')}</li>
            <li>{t('Your own memory stays closed; you choose what the company hears', 'Kendi hafızan kapalı kalır, şirketin duyacağını sen seçersin')}</li>
          </ul>
          <Link className="btn plain" href="/dashboard?ornek#sirket">{t('See an example', 'Örneğe bak')} <Arrow /></Link>
          <p className="note">{t('To open one for your company, write to', 'Şirketine açmak için yaz:')} <a href="mailto:info@echovirtualworld.com?subject=Forenod">info@echovirtualworld.com</a></p>
        </section>}
      </div>
      <p className="note">{t('One credit is one telling of up to seven minutes, understood from end to end.', 'Bir kredi, yedi dakikaya kadar bir anlatışın baştan sona anlaşılması.')}</p>
    </section>
  );
}
