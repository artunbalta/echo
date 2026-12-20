'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ask, Refused } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { nameOf, word } from '@/lib/work';
import Unasked from '../ink/Unasked';
import { Icon } from './Shell';
import type { Mark, Result } from './types';
import s from './Game.module.css';

const THEM = ['', 'Birini', 'İkisini', 'Üçünü', 'Dördünü', 'Beşini', 'Altısını', 'Yedisini'];
const cap = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);
/** After the questions it never asked: which of them it should ask from now on. It can only add questions here, never take one away. */
export default function Back({ lang, r, marks }: { lang: Lang; r: Result; marks: Mark[] }) {
  const t = sayIn(lang);
  const { first, fine, guard } = r.back!;
  const [always, setAlways] = useState(guard.always);
  const [bad, setBad] = useState('');
  const n = first.length;
  const save = async (next: string[]): Promise<void> => {
    const was = always;
    setAlways(next);
    setBad('');
    try {
      await ask('/me/settings', { settings: { guard: { ...guard, always: next } } }, 'PATCH');
    } catch (e) {
      setAlways(was);
      setBad(oops((e as Refused).code, lang, (e as Refused).message));
    }
  };
  const left = first.filter((x) => !always.includes(x));
  return (
    <div className={s.stage}>
      <section className={s.result} data-result={`${r.called}/${r.of}`} data-kind="back">
        <div className={s.verdict}>
          <div className={s.time}>{t('The questions it never asked', 'Sormadığı sorular')}</div>
          <h1>
            {n === 0
              ? t('It was right not to ask.', 'Sormamakta haklıymış.')
              : t(`${cap(word(n, 'en'))} needed asking.`, `${THEM[n] ?? `${n} tanesini`} sormalıydı.`)}
          </h1>
          {marks.length > 0 && (
            <div className={s.strip} aria-hidden="true">
              {marks.map((m, i) => (
                <i key={i} data-m={m ? 'yes' : 'no'} style={{ animationDelay: `${i * 45}ms` }} />
              ))}
            </div>
          )}
          <p className={s.note}>
            {t(
              `I called ${r.called} of your ${r.of} answers.`,
              `${r.of} cevabının ${r.called} tanesini bildim.`,
            )}
          </p>
          <div className={s.onward}>
            {left.length > 0 ? (
              <button type="button" className="btn" onClick={() => void save([...always, ...left])}>
                {left.length === 1
                  ? t('Ask me first from now on', 'Bundan sonra önce sorsun')
                  : t(`Ask me first about these ${left.length}`, `Bu ${left.length} şeyi önce sorsun`)}{' '}
                <Icon />
              </button>
            ) : (
              <Link className="btn" href="/app" prefetch={false}>
                {t('Back to today', 'Bugüne dön')} <Icon />
              </Link>
            )}
          </div>
          <p className={s.small} role="status" style={{ marginTop: 16 }}>
            {bad ||
              (n > 0 && !left.length
                ? t(
                    'Done. Claude Code asks you first about these, also in auto mode.',
                    'Tamam. Claude Code bunları otomatik modda da önce sana soracak.',
                  )
                : t(
                    'None of this is a permission. It makes the guesses better, and can only add questions.',
                    'Buradaki hiçbir cevap izin sayılmaz. Tahminleri iyileştirir, en fazla soru ekler.',
                  ))}
          </p>
        </div>
        <div className={s.details}>
          <div className={s.shore}>
            <Unasked i={r.of} over />
          </div>
          {n > 0 && (
            <>
              <h2>{t('Should have asked', 'Sormalıydı')}</h2>
              <ul className={s.firsts}>
                {first.map((x) => (
                  <li key={x}>
                    <label>
                      <span>{nameOf(x, lang)}</span>
                      <small>{always.includes(x) ? t('Asks me first', 'Önce bana sorar') : ''}</small>
                      <input
                        type="checkbox"
                        role="switch"
                        className="switch"
                        checked={always.includes(x)}
                        onChange={() =>
                          void save(always.includes(x) ? always.filter((y) => y !== x) : [...always, x])
                        }
                        aria-label={t(
                          `Ask me before: ${nameOf(x, lang)}`,
                          `Önce bana sor: ${nameOf(x, lang)}`,
                        )}
                      />
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
          {fine.length > 0 && (
            <>
              <h2>{t('Fine without asking', 'Sormasa da olur')}</h2>
              <ul className={s.firsts}>
                {fine.map((x) => (
                  <li key={x}>
                    <label>
                      <span>{nameOf(x, lang)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
