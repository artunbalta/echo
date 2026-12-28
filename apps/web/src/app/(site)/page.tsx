import Link from 'next/link';
import { here } from '@/server/lang';
import { Arrow, Footer, Header } from '@/components/Site';
import { Language } from '@/components/Language';
import Seen from '@/components/Seen';
import DeskPlans from '@/components/landing/life/DeskPlans';
import Evidence from '@/components/landing/life/Evidence';
import Fills from '@/components/landing/life/Fills';
import Telling from '@/components/landing/life/Telling';
import Worlds from '@/components/landing/life/Worlds';
import { sells } from '@/lib/desk/paid';
import s from '@/components/landing/life/Life.module.css';

/** One story (C151): your life is being simulated, and all you do is talk. What Forenod does for somebody's coding agent has a page of its own (`/agents`). */
export default async function Home() {
  const { lang, t } = await here();
  return (
    <>
      <div className={s.first}>
        <Header wide />
        <main className={s.main}>
          <div>
            <h1>
              {(lang === 'tr' ? ['Hayatın artık', 'simüle oluyor.', 'Sen sadece', 'anlat.'] : ['Your life is', 'now simulated.', 'You just', 'talk.']).map((x) => <span key={x}>{x}</span>)}
            </h1>
            <p>{t('Say who you are, once. It draws your people, writes your calendar and your goals, and lives the months ahead of you, every way they can go.', 'Kim olduğunu bir kez anlat. İnsanlarını haritana, işlerini takvimine yazar, önündeki ayları gidebilecekleri her yoldan yaşar.')}</p>
            <div className={s.actions}>
              <Link className="btn" href="/start" prefetch={false}>{t('Start telling', 'Anlatmaya başla')} <Arrow /></Link>
              <a className="link" href="/dashboard?ornek">{t('Look at an example', 'Bir örneğe bak')}</a>
            </div>
            <p className="note" style={{ fontSize: 14 }}>{t('Free. No card. The desk speaks Turkish for now.', 'Ücretsiz. Kart istemez.')}</p>
          </div>
          <Telling lang={lang} />
        </main>
        <div className={s.bar1}>
          <nav aria-label={t('On this page', 'Bu sayfada')}>
            <a href="#writes">{t('What it writes', 'Neyi yazar')}</a>
            <a href="#worlds">{t('Your worlds', 'Dünyaların')}</a>
            <a href="#evidence">{t('The evidence', 'Kanıtı')}</a>
            <a href="#plans">{t('Plans', 'Planlar')}</a>
          </nav>
          <Language lang={lang} />
        </div>
      </div>
      <Fills lang={lang} />
      <Worlds lang={lang} />
      <Evidence lang={lang} />
      <DeskPlans lang={lang} sells={sells()} />
      <section className={s.last}>
        <h2>{t('You just talk.', 'Sen sadece anlat.')}</h2>
        <Link className="btn" href="/start" prefetch={false}>{t('Start telling', 'Anlatmaya başla')} <Arrow /></Link>
        <p className="note">{t('What you tell is kept in your account and sent to an AI service to be understood. It is not sold and not used for ads. You can take all of it with you, or delete it, whenever you like.', 'Anlattıkların hesabında durur, anlaşılması için bir yapay zekâ hizmetine gönderilir. Satılmaz, reklam için kullanılmaz. Hepsini istediğin an alabilir ya da silebilirsin.')} <a href="/privacy">{t('Privacy', 'Gizlilik')}</a></p>
      </section>
      <Seen name="landing_view" />
      <Footer />
    </>
  );
}
