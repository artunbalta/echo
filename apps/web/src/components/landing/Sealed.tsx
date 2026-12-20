'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { commit } from '@forenod/record';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from './Past';
import s from './Sections.module.css';

const SALT = '5f1d0c8ab27e44960d3c91be7a2f6508';
/** The seal, in the reader's own hands: change one letter and watch what happens to it. */
export default function Sealed({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  const first = t('You will say yes to npm test.', 'npm test için evet diyeceksin.');
  const [text, setText] = useState(first);
  useEffect(() => setText(first), [first]);
  const was = useMemo(() => commit(first, SALT), [first]);
  const now = useMemo(() => commit(text, SALT), [text]);
  const whole = was === now;
  return (
    <section className={s.band} id="seal" aria-labelledby="seal-title">
      <div className={s.two}>
        <svg className={s.wax} viewBox="0 0 400 290" aria-hidden="true" data-whole={whole}>
          <path d="M10 10h380v270H10Z" />
          <path
            d="M14 16 200 160 386 16M14 276l138-146M386 276 248 130"
            fill="none"
            stroke="#fff"
            strokeWidth="5"
          />
          <defs>
            <clipPath id="left-half">
              <path d="M130 88h74l-10 34 15 20-22 18 12 24-18 22 5 34h-56Z" />
            </clipPath>
            <clipPath id="right-half">
              <path d="M204 88h76v152h-94l-5-34 18-22-12-24 22-18-15-20Z" />
            </clipPath>
            <g id="wax-eye">
              <circle cx="200" cy="158" r="57" fill="#fff" />
              <circle cx="200" cy="158" r="47" fill="#000" />
              <circle cx="200" cy="158" r="20" fill="#fff" />
              <circle cx="200" cy="158" r="10" fill="#000" />
            </g>
          </defs>
          {whole ? (
            <use href="#wax-eye" />
          ) : (
            <>
              <circle cx="200" cy="158" r="57" />
              <g data-half="a">
                <use href="#wax-eye" clipPath="url(#left-half)" />
              </g>
              <g data-half="b">
                <use href="#wax-eye" clipPath="url(#right-half)" />
              </g>
            </>
          )}
        </svg>
        <div>
          <h2 id="seal-title">{t('Change one letter.', 'Tek bir harfi değiştir.')}</h2>
          <p className={s.lead}>
            {t(
              'Every guess is sealed before you answer. Nobody can go back and improve it, not even us.',
              'Her tahmin sen cevap vermeden mühürlenir. Sonradan kimse düzeltemez, biz bile.',
            )}
          </p>
          <label className={s.slip}>
            <span className="hush">{t('The sealed sentence', 'Mühürlü cümle')}</span>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={90}
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <div className={s.hash} aria-hidden="true">
            {[...now].map((c, i) => (
              <span key={i} data-off={c !== was[i] || undefined}>
                {c}
              </span>
            ))}
          </div>
          <p className={s.verdict} aria-live="polite">
            {whole
              ? t('The seal holds.', 'Mühür sağlam.')
              : t('Broken. This is not what was sealed.', 'Kırıldı. Mühürlenen bu değildi.')}
          </p>
          {whole ? (
            <Link className={s.under} href="/verify">
              {t('Check a real record', 'Gerçek bir kaydı denetle')} <Right />
            </Link>
          ) : (
            <button type="button" className={s.under} onClick={() => setText(first)}>
              {t('Put it back', 'Eski hâline getir')} <Right />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
