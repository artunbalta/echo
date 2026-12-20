'use client';

import { useState } from 'react';
import { ask, Refused } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { day } from '@/lib/work';
import s from './Me.module.css';

export interface PastRow {
  id: string;
  at: string;
  project: string | null;
  on: string | null;
  title: string;
  chose: string;
  because: string | null;
}
/** What was read out of their own old reviews, in full. Each can be deleted, their own words alone, or all of it at once. */
export default function Past({ rows, lang, tz }: { rows: PastRow[]; lang: Lang; tz?: string }) {
  const t = sayIn(lang);
  const [left, setLeft] = useState(rows);
  const [all, setAll] = useState(false);
  const [sure, setSure] = useState(false);
  const [bad, setBad] = useState('');
  const gone = async (path: string, then: (l: PastRow[]) => PastRow[]): Promise<void> => {
    setBad('');
    setSure(false);
    try {
      await ask(`/learn${path}`, undefined, 'DELETE');
      setLeft(then);
    } catch (e) {
      setBad(oops((e as Refused).code, lang, (e as Refused).message));
    }
  };
  const some = all ? left : left.slice(0, 5);
  return (
    <div className={s.said}>
      <ul>
        {some.map((x) => (
          <li key={x.id}>
            {x.because && <p>“{x.because}”</p>}
            <span className={s.went}>
              {x.title}. <b>{x.chose}.</b>
            </span>
            <small>
              <span>{[day(x.at, lang, tz), x.project, x.on].filter(Boolean).join(', ')}</span>
              <button
                type="button"
                aria-label={t(`Delete “${x.chose}”`, `“${x.chose}” sil`)}
                onClick={() => gone(`/${x.id}`, (l) => l.filter((y) => y.id !== x.id))}
              >
                {t('Delete', 'Sil')}
              </button>
            </small>
          </li>
        ))}
      </ul>
      <div className={s.foot}>
        {left.length > some.length && (
          <button type="button" className={s.rest} onClick={() => setAll(true)}>
            {t(`${left.length - some.length} more`, `${left.length - some.length} tane daha`)}
          </button>
        )}
        {left.some((x) => x.because) && (
          <button
            type="button"
            className={s.rest}
            onClick={() => gone('/words', (l) => l.map((x) => ({ ...x, because: null })))}
          >
            {t('Delete only my words', 'Yalnız sözlerimi sil')}
          </button>
        )}
        {left.length > 0 && (
          <button
            type="button"
            className={s.rest}
            onClick={() => (sure ? gone('', () => []) : setSure(true))}
          >
            {sure ? t('Really all of it?', 'Gerçekten hepsi mi?') : t('Delete all of it', 'Hepsini sil')}
          </button>
        )}
      </div>
      <p className="note" role="status">
        {bad || (left.length ? '' : t('All of it is gone.', 'Hepsi silindi.'))}
      </p>
    </div>
  );
}
