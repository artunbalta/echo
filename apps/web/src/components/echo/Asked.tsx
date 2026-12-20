'use client';

import { useState } from 'react';
import { ask, Refused } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { day } from '@/lib/work';
import type { AskedRow } from './types';
import s from './Echo.module.css';

const FIRST = 8;
/** Every question a lent echo was asked. What it said is told once its owner has chosen, or when they ask to see it first. */
export default function Asked({ rows, lang, tz }: { rows: AskedRow[]; lang: Lang; tz?: string }) {
  const t = sayIn(lang);
  const [all, setAll] = useState(false);
  const [list, setList] = useState(rows);
  const [busy, setBusy] = useState('');
  const [bad, setBad] = useState('');
  const put = (id: string, x: Partial<AskedRow>) =>
    setList((l) => l.map((y) => (y.id === id ? { ...y, ...x } : y)));
  const run = async (id: string, f: () => Promise<void>) => {
    setBusy(id);
    setBad('');
    try {
      await f();
    } catch (e) {
      setBad(oops((e as Refused).code, lang, (e as Refused).message));
    } finally {
      setBusy('');
    }
  };
  const choose = (x: AskedRow, way: { id: string; label: string }) =>
    run(x.id, async () => {
      const r = await ask<{ said: string | null; would: string | null }>(`/echo/asked/${x.id}`, {
        option: way.id,
      });
      put(x.id, { open: false, you: way.label, said: r.said, would: r.would });
    });
  const look = (x: AskedRow) =>
    run(x.id, async () => {
      const r = await ask<{ said: string }>(`/echo/asked/${x.id}/look`, {});
      put(x.id, { looked: true, said: r.said });
    });
  const went = (x: AskedRow) => {
    if (x.forgotten) return t('You took this one back.', 'Bunu geri aldın.');
    if (x.state === 'own')
      return (
        <>
          {t('It passed on what you had settled before: ', 'Daha önce verdiğin kararı iletti: ')}
          <b>{x.said}.</b>
        </>
      );
    if (x.open)
      return x.state === 'answered' ? (
        x.looked ? (
          <>
            {t('It said: ', 'Dediği: ')}
            <b>{x.said}.</b> {t('Would you have gone another way?', 'Sen başkasını mı seçerdin?')}
          </>
        ) : (
          t('It has answered. Which way would you have gone?', 'Cevap verdi. Sen hangisini seçerdin?')
        )
      ) : x.quiet ? (
        x.state === 'call' ? (
          t(
            'It only keeps score, so it told them nothing. It was small, and they went on by themselves. Which way would you go?',
            'Yalnız puan tutuyor, onlara bir şey demedi. Küçük bir şeydi, kendileri devam ettiler. Sen hangisini seçerdin?',
          )
        ) : (
          t(
            'It only keeps score, so it told them nothing. Which way would you go?',
            'Yalnız puan tutuyor, onlara bir şey demedi. Sen hangisini seçerdin?',
          )
        )
      ) : x.state === 'call' ? (
        t(
          'It didn’t know. It was small, so they went on by themselves. Which way would you go?',
          'Bilmiyordu. Küçük bir şeydi, kendileri devam ettiler. Sen hangisini seçerdin?',
        )
      ) : (
        t('It didn’t know. Which way would you go?', 'Bilmiyordu. Sen hangisini seçerdin?')
      );
    if (!x.you)
      return x.said ? (
        <>
          {x.state === 'call'
            ? x.quiet
              ? t('It told them nothing. They went on with: ', 'Onlara bir şey demedi. Onların seçtiği: ')
              : t('It didn’t know. They went on with: ', 'Bilmiyordu. Onların seçtiği: ')
            : t('It said: ', 'Dediği: ')}
          <b>{x.said}.</b>
        </>
      ) : x.quiet ? (
        t('It only kept score.', 'Yalnız puan tutuyordu.')
      ) : (
        t('It didn’t know.', 'Bilmiyordu.')
      );
    return (
      <>
        {t('You: ', 'Sen: ')}
        <b>{x.you}.</b>{' '}
        {x.would && (
          <>
            {x.would === x.you
              ? t('It would have said the same.', 'O da aynısını derdi.')
              : t(`It would have said: ${x.would}.`, `Onun diyeceği: ${x.would}.`)}{' '}
          </>
        )}
        {x.state === 'answered'
          ? x.said === x.you
            ? t('It had said the same.', 'O da aynısını demişti.')
            : t(`It had said: ${x.said}.`, `Onun dediği: ${x.said}.`)
          : x.state === 'call' && x.said
            ? x.said === x.you
              ? t('They had gone the same way.', 'Onlar da aynısını seçmişti.')
              : t(`They had gone on with: ${x.said}.`, `Onların seçtiği: ${x.said}.`)
            : x.would
              ? ''
              : t('It didn’t know.', 'O bilmiyordu.')}
      </>
    );
  };
  const some = all ? list : list.slice(0, FIRST);
  return (
    <div>
      <ul className={s.asked}>
        {some.map((x, i) => (
          <li key={`${x.id}${i}`} data-state={x.state} data-open={x.open || undefined}>
            {x.title && <h3>{x.title}</h3>}
            {x.open && x.text && <p>{x.text}</p>}
            <p className={s.went} role="status">
              {went(x)}
            </p>
            {x.open && (
              <div className={s.ways}>
                {x.ways
                  .filter((w) => !x.looked || w.label !== x.said)
                  .map((w) => (
                    <button key={w.id} type="button" disabled={busy === x.id} onClick={() => choose(x, w)}>
                      {w.label}
                    </button>
                  ))}
              </div>
            )}
            <div className={s.foot}>
              <span>
                {[
                  x.by ?? t('Somebody who has left', 'Artık burada olmayan biri'),
                  x.client,
                  x.project,
                  x.kind,
                ]
                  .filter(Boolean)
                  .join(', ')}
                {`, ${day(x.at, lang, tz)}`}
              </span>
              <span>
                {x.open && x.state === 'answered' && !x.looked && (
                  <button type="button" disabled={busy === x.id} onClick={() => look(x)}>
                    {t('Show me what it said first', 'Önce ne dediğini göster')}
                  </button>
                )}
                {x.title && (
                  <button
                    type="button"
                    disabled={busy === x.id}
                    aria-label={t(`Delete “${x.title}”`, `“${x.title}” sil`)}
                    onClick={() =>
                      run(x.id, async () => {
                        await ask(`/echo/asked/${x.id}`, undefined, 'DELETE');
                        put(x.id, { forgotten: true, open: false, title: null, text: null, ways: [] });
                      })
                    }
                  >
                    {t('Delete', 'Sil')}
                  </button>
                )}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {list.length > some.length && (
        <button type="button" className={s.more} onClick={() => setAll(true)}>
          {t(`${list.length - some.length} more`, `${list.length - some.length} tane daha`)}
        </button>
      )}
      {bad && (
        <p className="note" role="alert">
          {bad}
        </p>
      )}
    </div>
  );
}
