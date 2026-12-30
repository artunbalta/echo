import Link from 'next/link';
import { COMPANIES, DESK } from '@/lib/desk/plans';
import { usd } from '@/lib/money';
import { sayIn, type Lang } from '@/lib/say';
import { Arrow } from '@/components/Site';
import s from './Life.module.css';

/** What each plan holds, from the one list (`lib/desk/plans.ts`). */
export default function DeskPlans({ lang, sells, title = true }: { lang: Lang; /** Whether it can be paid for here today (`lib/desk/paid.ts`). */ sells: boolean; title?: boolean }) {
  const t = sayIn(lang), m = t('a month', 'ayda');
  return (
    <section className={s.part} id="plans">
      {title && <h2>{t('Start free.', 'Ücretsiz başla.')}</h2>}
      <div className={s.plans}>
        <section>
          <h3>{t('Free', 'Ücretsiz')}</h3><p className={s.price}><b>{usd(0, lang)}</b></p>
          <ul>
            <li>{t('Your card, your diary, your map', 'Ana kartın, günlüğün, haritan')}</li>
            <li>{t('Compare two paths and save a work block to your calendar', 'İki yolu karşılaştır, takvimine çalışma bloğu ekle')}</li>
            <li>{t(`${DESK.free.worlds} of your worlds; step into the first`, `${DESK.free.worlds} dünyan; birincisine girebilirsin`)}</li>
            <li>{t(`Your first ${DESK.free.credits} tellings, about a week`, `İlk ${DESK.free.credits} anlatışın, bir hafta kadar`)}</li>
          </ul>
          <Link className="btn plain" href="/start?plan=free">{t('Start free', 'Ücretsiz başla')} <Arrow /></Link>
        </section>
        <section>
          <h3>Pro</h3><p className={s.price}><b>{usd(DESK.pro.month, lang)}</b> <span>{m}</span></p>
          <ul>
            <li>{t('All of your worlds, and any of them to play', 'Dünyalarının hepsi, istediğine gir')}</li>
            <li>{t('What others on your roads lived in ten years, in figures', 'Aynı yolları seçenlerin on yılı, sayılarıyla')}</li>
            <li>{t('Use new diary entries each week and refine time estimates with your results', 'Her hafta yeni günlüklerle plan yap, süreleri kendi sonuçlarınla düzelt')}</li>
            <li>{t('LinkedIn, calendar and note files', 'LinkedIn, takvim ve not dosyaların')}</li>
            <li>{t(`${DESK.pro.credits} tellings a month`, `Ayda ${DESK.pro.credits} anlatış`)}</li>
          </ul>
          {sells ? <Link className="btn" href="/start?plan=pro">{t('Start with Pro', 'Pro’yla başla')} <Arrow /></Link> : <Link className="btn" href="/start">{t('Start free', 'Ücretsiz başla')} <Arrow /></Link>}
          {!sells && <p className="note">{t('Paying isn’t open yet. In Settings you can ask to be told.', 'Ödeme henüz açık değil. Ayarlardan haber isteyebilirsin.')}</p>}
        </section>
        <section>
          <h3>Ultra</h3><p className={s.price}><b>{usd(DESK.ultra.month, lang)}</b> <span>{m}</span></p>
          <ul>
            <li>{t('Everything in Pro', 'Pro’daki her şey')}</li>
            <li>{t(`${DESK.ultra.credits!.toLocaleString('en-US')} tellings a month, ten times Pro`, `Ayda ${DESK.ultra.credits!.toLocaleString('tr-TR')} anlatış, Pro’nun on katı`)}</li>
            <li>{t('Enough to talk all day long', 'Gün boyu konuşsan yeter')}</li>
          </ul>
          {sells ? <Link className="btn plain" href="/start?plan=ultra">{t('Start with Ultra', 'Ultra’yla başla')} <Arrow /></Link> : <Link className="btn plain" href="/start">{t('Start free', 'Ücretsiz başla')} <Arrow /></Link>}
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
      <p className="note">{t('One telling is up to three and a half minutes of talking, understood from end to end; a longer one counts as two. Tax is in the price of Pro and Ultra.', 'Bir anlatış, üç buçuk dakikaya kadar konuşmandır, baştan sona anlaşılır; daha uzunu iki sayılır. Pro ve Ultra’nın fiyatına vergi dahildir.')}</p>
    </section>
  );
}
