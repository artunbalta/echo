'use client';

import { useEffect, useRef, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import { copy } from '../game/Send';
import s from './Me.module.css';

/** What an agent is told, word for word, and a way to hand it to one that isn't connected. */
export default function Note({ lines, lang }: { lines: string[]; lang: Lang }) {
  const t = sayIn(lang);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className={s.note}>
      <ul>
        {lines.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <button
        type="button"
        className="link"
        onClick={async () => {
          await copy(
            `${t('How I decide, written from my own choices. Background, not permission.', 'Nasıl karar verdiğim, kendi seçimlerimden yazıldı. Bilgi içindir, izin değildir.')}\n${lines.map((x) => `- ${x}`).join('\n')}`,
          );
          setDone(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setDone(false), 1600);
        }}
      >
        {done ? t('Copied', 'Kopyalandı') : t('Copy for any agent', 'Herhangi bir ajan için kopyala')}
      </button>
    </div>
  );
}
