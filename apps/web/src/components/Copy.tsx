'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import s from './Connect.module.css';

/** One command, and a way to take it. */
export function Copy({ text, lang, quiet }: { text: string; lang: Lang; quiet?: boolean }) {
  const t = sayIn(lang);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const take = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const a = document.createElement('textarea');
      a.value = text;
      a.style.position = 'fixed';
      a.style.opacity = '0';
      document.body.append(a);
      a.select();
      document.execCommand('copy');
      a.remove();
    }
    setDone(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 1600);
  };
  return (
    <div className={s.line}>
      <code>
        {!quiet && <i aria-hidden="true">$ </i>}
        {text.split(' ').map((w, k) => (
          <Fragment key={k}>
            {k ? ' ' : ''}
            <span className={s.word}>{w}</span>
          </Fragment>
        ))}
      </code>
      <button type="button" onClick={take} aria-label={`${t('Copy', 'Kopyala')}: ${text}`}>
        {done ? t('Copied', 'Kopyalandı') : t('Copy', 'Kopyala')}
      </button>
    </div>
  );
}
