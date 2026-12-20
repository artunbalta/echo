'use client';

import { useEffect, useRef, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from './Past';
import s from './Sections.module.css';

type Stage = 'offer' | 'given' | 'back' | 'later' | 'never';
/** The offer as it really looks, with three runs played out. Everything in it is an example and says so. */
export default function Earn({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  const [stage, setStage] = useState<Stage>('offer');
  const [n, setN] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (stage !== 'given') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setN(3);
    setN(0);
    const all = [500, 1300, 2300].map((ms, i) => setTimeout(() => setN(i + 1), ms));
    return () => all.forEach(clearTimeout);
  }, [stage]);
  const go = (to: Stage) => {
    setStage(to);
    box.current?.focus({ preventScroll: true });
  };
  return (
    <section className={s.band} id="earn" aria-labelledby="earn-title">
      <div className={s.two}>
        <div>
          <h2 id="earn-title">{t('One thing at a time.', 'Her seferinde tek bir iş.')}</h2>
          <p className={s.lead}>
            {t(
              'When it keeps guessing you right, it asks for one thing. Take it back anytime.',
              'Seni hep doğru bilince tek bir iş için izin ister. İstediğin an geri al.',
            )}
          </p>
        </div>
        <div className={s.card} ref={box} tabIndex={-1} aria-live="polite" data-stage={stage}>
          {stage === 'offer' && (
            <div className="rise" key="offer">
              <h3>{t('Run tests without asking?', 'Testler sormadan çalışsın mı?')}</h3>
              <p>
                {t(
                  'You said yes 22 times in 9 days. I called all 22.',
                  '9 günde 22 kez evet dedin. 22’sini de bildim.',
                )}
              </p>
              <div className={s.rows}>
                <button type="button" onClick={() => go('given')}>
                  {t('Allow, and tell me', 'İzin ver, bana da söyle')} <Right />
                </button>
                <button type="button" onClick={() => go('later')}>
                  {t('Not yet', 'Şimdi değil')} <Right />
                </button>
                <button type="button" onClick={() => go('never')}>
                  {t('Never offer this', 'Bunu bir daha önerme')} <Right />
                </button>
              </div>
            </div>
          )}
          {stage === 'given' && (
            <div key="given">
              <h3>{t('On its own today', 'Bugün kendi başına')}</h3>
              <ul className={s.log}>
                {n > 0 && (
                  <li className="rise">
                    <span className="num">14:02</span>
                    <code>npm test</code>
                    <b>{t('nodded through', 'baş salladı')}</b>
                  </li>
                )}
                {n > 1 && (
                  <li className="rise">
                    <span className="num">14:31</span>
                    <code>npm test</code>
                    <b>
                      <button type="button" className={s.under} onClick={() => go('back')}>
                        {t('That was wrong', 'Bu yanlıştı')}
                      </button>
                    </b>
                  </li>
                )}
                {n > 2 && (
                  <li className="rise" data-stop="">
                    <span className="num">14:40</span>
                    <code>npm test && rm -rf ~</code>
                    <b>{t('asks you', 'sana soruyor')}</b>
                  </li>
                )}
              </ul>
            </div>
          )}
          {stage === 'back' && (
            <div className="rise" key="back">
              <h3>{t('Got it.', 'Anlaşıldı.')}</h3>
              <p>
                {t(
                  'Back to asking. I’ll offer again after 15 yeses in a row.',
                  'Yine soruyorum. Üst üste 15 evetten sonra yeniden öneririm.',
                )}
              </p>
              <button type="button" className={s.under} onClick={() => go('offer')}>
                {t('Once more', 'Bir daha')} <Right />
              </button>
            </div>
          )}
          {(stage === 'later' || stage === 'never') && (
            <div className="rise" key={stage}>
              <h3>
                {stage === 'later'
                  ? t('Then I keep asking.', 'O zaman sormaya devam.')
                  : t('I won’t bring it up again.', 'Bir daha açmam.')}
              </h3>
              <p>
                {stage === 'later'
                  ? t('Nothing changes until you say so.', 'Sen demedikçe hiçbir şey değişmez.')
                  : t('You can change your mind in your dashboard.', 'Fikrini panodan değiştirebilirsin.')}
              </p>
              <button type="button" className={s.under} onClick={() => go('offer')}>
                {t('Once more', 'Bir daha')} <Right />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
