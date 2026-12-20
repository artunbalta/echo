'use client';

/**
 * The same walker, the same second, from the inside: what the network sees and weighs just now, how wrong it was, and
 * where the point has gone. Everything here is the worker's own number at that instant; nothing is played back.
 */
import { useRef } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import Brain from '../live/Brain';
import Loss, { dots, type LossCurve } from '../live/Loss';
import Shadow from '../live/Shadow';
import v from '../live/live.module.css';
import b from '../landing/Sections.module.css';
import { useSeen, useStreet } from './shared';
import s from './Inside.module.css';

/** No stretches yet: what is drawn before the first report. */
const NONE: LossCurve = { me: new Float32Array(0), general: new Float32Array(0), n: new Uint16Array(0) };

export default function Inside({ lang }: { lang: Lang }) {
  const t = sayIn(lang),
    box = useRef<HTMLElement>(null),
    { report: r, before, shadow, who, net, state } = useStreet();
  useSeen(box, true);
  const you = who !== 'other',
    name = you ? t('you', 'sen') : t('this walker', 'bu yürüyen');
  const big = net ? net.size.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en') : '…';
  // Never an empty hole: their own curve once it has two dots, until then the invented walker's it learned before
  // (said so on it), and before anything has come, the empty chart.
  const own = r && dots(r.curve) > 1 ? r.curve : null,
    curve: LossCurve = own ?? before ?? NONE,
    whose = own
      ? you
        ? t('your point', 'senin noktan')
        : t('this walker’s point', 'bu yürüyenin noktası')
      : t('the invented walker', 'uydurma yürüyüşçü');
  return (
    <section className={b.band} id="inside" aria-labelledby="inside-title" ref={box}>
      <div className={b.top}>
        <h2 id="inside-title">{t('This is it, learning.', 'İşte, öğrenirken.')}</h2>
        <p>
          {t(
            'It guesses the next second, then looks. The surprise moves one point.',
            'Bir sonraki saniyeyi tahmin eder, sonra bakar. Şaşkınlığı tek bir noktayı oynatır.',
          )}
        </p>
      </div>
      {state === 'failed' ? (
        <p className={b.verdict} style={{ marginTop: 40 }}>
          {t('This browser could not run it.', 'Bu tarayıcı onu çalıştıramadı.')}
        </p>
      ) : (
        <div className={`${v.live} ${s.machine}`}>
          <div className={s.net}>
            <Brain picture={r?.picture ?? null} lang={lang} />
            <p>{t(`${big} numbers, running in this page.`, `Bu sayfada çalışan ${big} sayı.`)}</p>
          </div>
          <div className={s.low}>
            <div>
              <h3>{t('How wrong it was', 'Ne kadar yanıldığı')}</h3>
              <Loss
                curve={curve}
                lang={lang}
                tall={0.5}
                names={{ me: whose, general: t('anybody', 'herhangi biri') }}
                frame={
                  !r
                    ? t('Waking up.', 'Uyanıyor.')
                    : you
                      ? t('Yours begins after twenty seconds.', 'Seninki yirmi saniye sonra başlar.')
                      : t('The first dots come in twenty seconds.', 'İlk noktalar yirmi saniyede gelir.')
                }
              />
              {!own && before && you && (
                <p className={s.yet}>
                  {t('Yours begins after twenty seconds.', 'Seninki yirmi saniye sonra başlar.')}
                </p>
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
        {t('So far it has only seen invented walkers.', 'Şimdiye kadar yalnız uydurma yürüyüşçüler gördü.')}
      </p>
    </section>
  );
}
