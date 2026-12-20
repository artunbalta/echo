'use client';

import { useState } from 'react';
import { ask, Refused } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { day } from '@/lib/work';
import s from './Me.module.css';

export interface Asked {
  id: string;
  title: string;
  project: string | null;
  by: string | null;
  at: string;
  you: string | null;
  agent: string | null;
  taken: boolean;
  alone: boolean;
}
/** What their agents asked about their own projects. Which way it went is said only after they have answered. Each can be deleted. */
export default function Work({ rows, lang, tz }: { rows: Asked[]; lang: Lang; tz?: string }) {
  const t = sayIn(lang);
  const [left, setLeft] = useState(rows);
  const [all, setAll] = useState(false);
  const [bad, setBad] = useState('');
  const said = (x: Asked): string =>
    !x.you
      ? x.taken || x.alone
        ? t(
            'It has gone on. First say what you would have done.',
            'Devam etti. Önce sen ne yapardın, onu söyle.',
          )
        : t('Waiting for you.', 'Seni bekliyor.')
      : !x.agent
        ? t(`You: ${x.you}.`, `Sen: ${x.you}.`)
        : x.agent === x.you
          ? t(`${x.you}. The same as you.`, `${x.you}. Seninle aynı.`)
          : t(`You: ${x.you}. It: ${x.agent}.`, `Sen: ${x.you}. O: ${x.agent}.`);
  const some = all ? left : left.slice(0, 6);
  return (
    <div className={s.said}>
      <ul>
        {some.map((x) => (
          <li key={x.id}>
            <p>{x.title}</p>
            <span className={s.went}>{said(x)}</span>
            <small>
              <span>{[x.project, x.by, day(x.at, lang, tz)].filter(Boolean).join(', ')}</span>
              <button
                type="button"
                aria-label={t(`Delete “${x.title}”`, `“${x.title}” sil`)}
                onClick={async () => {
                  setBad('');
                  try {
                    await ask(`/game/forks/${x.id}`, undefined, 'DELETE');
                    setLeft((l) => l.filter((y) => y.id !== x.id));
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
      {left.length > some.length && (
        <button type="button" className={s.rest} onClick={() => setAll(true)}>
          {t(`${left.length - some.length} more`, `${left.length - some.length} tane daha`)}
        </button>
      )}
      <p className="note" role="status">
        {bad || (left.length ? '' : t('All of them are gone.', 'Hepsi silindi.'))}
      </p>
    </div>
  );
}
