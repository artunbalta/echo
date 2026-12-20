'use client';

/**
 * The same walker, the same second, from the inside: what the network sees and weighs just now, how wrong it was, and
 * where the point has gone. Everything here is the worker's own number at that instant; nothing is played back.
 */
import { useRef } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import Brain from '../live/Brain';
import Loss from '../live/Loss';
import Shadow from '../live/Shadow';
import v from '../live/live.module.css';
import b from '../landing/Sections.module.css';
import { useSeen, useStreet } from './shared';
import s from './Inside.module.css';

export default function Inside({ lang }: { lang: Lang }) {
  const t = sayIn(lang), box = useRef<HTMLElement>(null), { report: r, shadow, who, net, state } = useStreet();
  useSeen(box, true);
  const you = who !== 'other', name = you ? t('you', 'sen') : t('this walker', 'bu yürüyen');
  const big = net ? net.size.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en') : '…';
  return (
    <section className={b.band} id="inside" aria-labelledby="inside-title" ref={box}>
      <div className={b.top}>
        <h2 id="inside-title">{t('This is it, learning.', 'İşte, öğrenirken.')}</h2>
        <p>
          {t(
            'Ten times a second it guesses what they will do next, then looks at what they did. The surprise moves one point. No quiz, no list of traits.',
            'Saniyede on kez, sırada ne yapacağını tahmin eder, sonra ne yaptığına bakar. Şaşkınlığı tek bir noktayı oynatır. Test yok, özellik listesi yok.',
          )}
        </p>
      </div>
      {state === 'failed' ? (
        <p className={b.verdict} style={{ marginTop: 40 }}>{t('This browser could not run it.', 'Bu tarayıcı onu çalıştıramadı.')}</p>
      ) : (
        <div className={`${v.live} ${s.machine}`}>
          <div className={s.net}>
            <Brain picture={r?.picture ?? null} lang={lang} />
            <p>
              {t(
                `${big} numbers, the same for everybody, running in this page. A full square says yes, a hollow one no. The lines are what carries most this instant.`,
                `Herkes için aynı olan ${big} sayı, bu sayfanın içinde çalışıyor. Dolu kare evet, boş kare hayır diyor. Çizgiler, şu an en çok taşıyanlar.`,
              )}
            </p>
          </div>
          <div className={s.low}>
            <div>
              <h3>{t('How wrong it was', 'Ne kadar yanıldığı')}</h3>
              {r && r.curve.me.length > 1 ? (
                <Loss curve={r.curve} lang={lang} tall={0.5} names={{ me: you ? t('your point', 'senin noktan') : t('this walker’s point', 'bu yürüyenin noktası'), general: t('anybody', 'herhangi biri') }} />
              ) : (
                <div className={s.wait} aria-hidden="true" />
              )}
            </div>
            <div className={s.cast}>
              <h3>{t('Where the point is', 'Nokta nerede')}</h3>
              <Shadow cast={shadow} name={name} lang={lang} />
            </div>
          </div>
        </div>
      )}
      <p className={s.from}>
        {t(
          'The shared network has only ever seen invented walkers. Nobody real yet: you would be among the first.',
          'Ortak ağ bugüne kadar yalnız uydurma yürüyüşçüler gördü. Gerçek kimse yok: ilklerden biri sen olursun.',
        )}
      </p>
    </section>
  );
}
