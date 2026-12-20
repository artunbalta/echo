'use client';

import { useState } from 'react';
import { copy } from '@/components/game/Send';
import { sayIn, type Lang } from '@/lib/say';
import s from './Connect.module.css';

/** Things to say to the agent, to see the whole loop in a minute. */
export default function Tries({ lang, items }: { lang: Lang; items: { say: string; why: string }[] }) {
  const t = sayIn(lang);
  const [done, setDone] = useState(-1);
  return (
    <ul className={s.tries}>
      {items.map((x, i) => (
        <li key={x.say}>
          <p>“{x.say}”</p>
          <small>
            <span>{x.why}</span>
            <button
              type="button"
              onClick={async () => {
                await copy(x.say);
                setDone(i);
                setTimeout(() => setDone(-1), 1500);
              }}
            >
              {done === i ? t('Copied', 'Kopyalandı') : t('Copy', 'Kopyala')}
            </button>
          </small>
        </li>
      ))}
    </ul>
  );
}
