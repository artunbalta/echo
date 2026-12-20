'use client';

import { useState } from 'react';
import { ask, Refused } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import s from './Me.module.css';

/** The lines they wrote themselves. Each can be taken back, and is then gone. */
export default function Said({
  lines,
  lang,
}: {
  lines: { seal: string; title: string; text: string }[];
  lang: Lang;
}) {
  const t = sayIn(lang);
  const [left, setLeft] = useState(lines);
  const [bad, setBad] = useState('');
  return (
    <div className={s.said}>
      <ul>
        {left.map((x) => (
          <li key={x.seal}>
            <p>“{x.text}”</p>
            <small>
              <span>{x.title}</span>
              <button
                type="button"
                onClick={async () => {
                  setBad('');
                  try {
                    await ask('/game/say', { seal: x.seal, text: '' });
                    setLeft((l) => l.filter((y) => y.seal !== x.seal));
                  } catch (e) {
                    setBad(oops((e as Refused).code, lang, (e as Refused).message));
                  }
                }}
              >
                {t('Delete', 'Sil')}
              </button>
            </small>
          </li>
        ))}
      </ul>
      <p className="note" role="status">
        {bad || (left.length ? '' : t('All of them are gone.', 'Hepsi silindi.'))}
      </p>
    </div>
  );
}
