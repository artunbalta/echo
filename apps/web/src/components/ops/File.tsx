'use client';

import { useEffect, useRef, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import s from './Ops.module.css';

/** A whole file to take away. */
export default function File({ text, name, lang }: { text: string; name: string; lang: Lang }) {
  const t = sayIn(lang);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const take = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1600);
    } catch {
      /* they can still select it */
    }
  };
  return (
    <div>
      <div className={s.fileHead}>
        <code>{name}</code>
        <button type="button" onClick={take} aria-label={`${t('Copy', 'Kopyala')}: ${name}`}>
          {done ? t('Copied', 'Kopyalandı') : t('Copy', 'Kopyala')}
        </button>
      </div>
      <pre className={s.file} tabIndex={0} aria-label={name}>
        {text}
      </pre>
    </div>
  );
}
