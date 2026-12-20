import Link from 'next/link';
import { here } from '@/server/lang';
import { site } from '@/server/api';
import { where } from '@/server/where';
import { Arrow, Footer, Header } from '@/components/Site';
import { Language } from '@/components/Language';
import Seen from '@/components/Seen';
import { OPEN_VILLAGE_PATH } from '@/lib/openVillage';
import Film from '@/components/film/Film';
import Agent from '@/components/landing/Agent';
import Earn from '@/components/landing/Earn';
import Founding from '@/components/landing/Founding';
import Past from '@/components/landing/Past';
import Shown from '@/components/landing/Shown';
import Sealed from '@/components/landing/Sealed';
import Inside from '@/components/street/Inside';
import Street from '@/components/street/Street';
import Teams from '@/components/landing/Teams';
import World from '@/components/landing/World';
import o from '@/components/landing/Open.module.css';
import s from '@/components/landing/Landing.module.css';

export default async function Home() {
  const [{ lang, t }, w] = [await here(), await where()];
  return (
    <>
      <div className={`${s.page} ${o.page}`}>
        <Header wide />
        <main className={`${s.main} ${o.main}`}>
          <div className={o.copy}>
            <h1>
              {lang === 'tr' ? (
                <>
                  Seni öğrenir.
                  <br />
                  Sonra senin
                  <br />
                  gibi davranır.
                </>
              ) : (
                <>
                  It learns you.
                  <br />
                  Then it acts
                  <br />
                  like you.
                </>
              )}
            </h1>
            <p>
              {t(
                'Walk into a living village. Nobody asks you anything. A small neural network in your browser watches how you walk, look, stop and talk, and learns you ten times a second.',
                'Yaşayan bir köye gir. Kimse sana bir şey sormaz. Tarayıcındaki küçük bir sinir ağı nasıl yürüdüğüne, baktığına, durduğuna ve konuştuğuna bakar, seni saniyede on kez öğrenir.',
              )}
            </p>
            <div className={s.actions}>
              <Link className={s.play} href={OPEN_VILLAGE_PATH} prefetch={false}>
                {t('Enter the world', 'Dünyaya gir')} <Arrow />
              </Link>
              <Link className={s.friend} href="/connect">
                {t('Connect Claude Code', 'Claude Code’u bağla')}
              </Link>
            </div>
            <div className={s.hint}>
              {t(
                'No account. The record of how you move stays in your browser.',
                'Üyelik yok. Nasıl hareket ettiğinin kaydı tarayıcında kalır.',
              )}
            </div>
          </div>
          <div className={o.map}>
            <Street lang={lang} />
          </div>
        </main>
        <div className={s.footer}>
          <nav aria-label={t('On this page', 'Bu sayfada')}>
            <a href="#inside">{t('See it learn', 'Öğrenişini gör')}</a>
            <a href="#world">{t('The world', 'Dünya')}</a>
            <a href="#agent">{t('Your agent', 'Ajanın')}</a>
            <a href="#teams">{t('For a team', 'Ekip için')}</a>
            <Language lang={lang} />
          </nav>
        </div>
      </div>
      <Inside lang={lang} />
      <World lang={lang} />
      <Agent lang={lang} where={w} />
      <Film lang={lang} />
      <Past lang={lang} />
      <Earn lang={lang} />
      <Sealed lang={lang} />
      <Teams
        lang={lang}
        command={w.local ? 'forenod learn github --test' : 'npx forenod learn github --test'}
      />
      <Shown lang={lang} />
      <Founding lang={lang} gate={(await site()).inviteOnly} />
      <Seen name="landing_view" />
      <Footer />
    </>
  );
}
