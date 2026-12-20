import Link from 'next/link';
import { here } from '@/server/lang';
import { site } from '@/server/api';
import { where } from '@/server/where';
import { Arrow, Footer, Header } from '@/components/Site';
import { Language } from '@/components/Language';
import Seen from '@/components/Seen';
import Connect from '@/components/Connect';
import { Copy } from '@/components/Copy';
import Film from '@/components/film/Film';
import Earn from '@/components/landing/Earn';
import Founding from '@/components/landing/Founding';
import Hero from '@/components/landing/Hero';
import Moves from '@/components/landing/Moves';
import { moves } from '@/components/landing/ferry';
import Past from '@/components/landing/Past';
import Sealed from '@/components/landing/Sealed';
import Field from '@/components/look/Field';
import { EXAMPLE, words } from '@/components/look/words';
import s from '@/components/landing/Landing.module.css';
import b from '@/components/landing/Sections.module.css';
import k from '@/components/look/Look.module.css';

export default async function Home() {
  const [{ lang, t }, w] = [await here(), await where()];
  return (
    <>
      <div className={s.page}>
        <Header wide />
        <main className={s.main}>
          <div className={s.copy}>
            <h1>
              {lang === 'tr' ? (
                <>
                  Senden önce
                  <br />
                  baş sallar.
                </>
              ) : (
                <>
                  It nods
                  <br />
                  before you do.
                </>
              )}
            </h1>
            <p>
              {t('A game that learns you.', 'Seni öğrenen bir oyun.')}
              <br />
              {t('An agent that acts like you.', 'Senin gibi davranan bir ajan.')}
            </p>
            <div className={s.actions}>
              <Link className={s.play} href="/play">
                {t('Play', 'Oyna')} <Arrow />
              </Link>
              <Link className={s.friend} href="/connect">
                {t('Connect Claude Code', 'Claude Code’u bağla')}
              </Link>
            </div>
            <div className={s.hint}>
              {t('The Last Ferry. Three minutes, no account.', 'Son Vapur. Üç dakika, üyelik gerekmez.')}
            </div>
          </div>
          <Hero lang={lang} />
        </main>
        <div className={s.footer}>
          <nav aria-label={t('On this page', 'Bu sayfada')}>
            <a href="#film">{t('Watch the film', 'Filmi izle')}</a>
            <a href="#point">{t('Be a point', 'Nokta ol')}</a>
            <a href="#past">{t('Try to get past it', 'Geçmeyi dene')}</a>
            <a href="#connect">{t('Connect', 'Bağla')}</a>
            <Language lang={lang} />
          </nav>
        </div>
      </div>
      <Film lang={lang} />
      <Moves lang={lang} all={moves(lang)} />
      <Past lang={lang} />
      <Earn lang={lang} />
      <Sealed lang={lang} />
      <section className={b.band} id="connect" aria-labelledby="connect-title">
        <div className={b.wire}>
          <div>
            <h2 id="connect-title">{t('Two commands.', 'İki komut.')}</h2>
            <p className={b.lead}>
              {t(
                'Work as you always do. Forenod sits beside your agent and guesses.',
                'Her zamanki gibi çalış. Forenod ajanının yanında durur ve tahmin eder.',
              )}
            </p>
          </div>
          <Connect lang={lang} where={w} />
        </div>
      </section>
      <section className={b.band} id="lookback" aria-labelledby="look-title">
        <div className={b.top}>
          <h2 id="look-title">{t('What did it do without asking?', 'Sormadan neler yaptı?')}</h2>
          <div>
            <p>
              {t(
                'Claude Code keeps a history. One command counts it, on your own computer. Nothing is sent.',
                'Claude Code geçmişini tutar. Tek komut onu kendi bilgisayarında sayar. Hiçbir şey gönderilmez.',
              )}
            </p>
            <div className={k.line}>
              <Copy lang={lang} text={w.local ? 'forenod lookback' : 'npx forenod lookback'} />
            </div>
          </div>
        </div>
        <Field look={EXAMPLE} label={words(EXAMPLE, lang).label} />
        <p className={k.under}>
          {t(
            'An example. Each square is one thing an agent did, in order. The white ones are the times it asked.',
            'Bir örnek. Her kare ajanın yaptığı bir iş, sırasıyla. Beyazlar, sorduğu anlar.',
          )}
        </p>
      </section>
      <Founding lang={lang} gate={(await site()).inviteOnly} />
      <Seen name="landing_view" />
      <Footer />
    </>
  );
}
