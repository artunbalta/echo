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
              'It watches for at least a week. When it keeps guessing you right, it asks for one kind of action. You say yes here, on the web, and take it back whenever you like.',
              'En az bir hafta izler. Seni doğru bilmeyi sürdürünce tek bir iş türü için izin ister. Evet’i burada, sitede verirsin; istediğin an geri alırsın.',
            )}
          </p>
        </div>
        <div className={s.card} ref={box} tabIndex={-1} aria-live="polite" data-stage={stage}>
          <p className={s.small}>{t('An example', 'Bir örnek')}</p>
          {stage === 'offer' && (
            <div className="rise" key="offer">
              <h3>{t('Run tests without asking?', 'Testler sormadan çalışsın mı?')}</h3>
              <p>
                {t(
                  'You approved 22 of 22 over 9 days. I predicted 22 of them. I’d let your agent do this on its own and list every time it does. If one is ever wrong, I go back to asking.',
                  '9 günde 22 sorunun 22’sine evet dedin. 22’sini de bildim. Ajanın bunu kendi yapsın, ben her seferini listeleyeyim. Bir kez bile yanlış olursa sormaya geri dönerim.',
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
                  'I’ve gone back to asking about running tests. I’ll offer again after 15 approvals in a row.',
                  'Testleri çalıştırmayı yine sormaya başladım. Üst üste 15 onaydan sonra yeniden öneririm.',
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
