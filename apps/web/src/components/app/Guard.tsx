'use client';

import { useState } from 'react';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { count, nameOf } from '@/lib/work';
import s from './App.module.css';

export interface GuardSettings {
  always: string[];
  predicted: boolean;
  budget: number;
}
export interface Ran {
  type: string;
  n: number;
  last: string;
  never: boolean;
}
/** Your agent often does not ask at all. Here you say what it should ask about after all. */
export default function Guard({
  guard,
  ran,
  lang,
  all,
  asked = {},
}: {
  guard: GuardSettings;
  ran: Ran[];
  lang: Lang;
  /** every kind of action, not only what has come up; `hard` ones are never approved for you */
  all?: { type: string; hard: boolean }[];
  /** how often you were asked about a kind so far */
  asked?: Record<string, number>;
}) {
  const t = sayIn(lang);
  const [g, setG] = useState(guard);
  const [bad, setBad] = useState('');
  const save = async (next: GuardSettings) => {
    const was = g;
    setG(next);
    setBad('');
    try {
      await ask('/me/settings', { settings: { guard: next } }, 'PATCH');
    } catch (e: any) {
      setG(was);
      setBad(oops(e.code, lang, e.message));
    }
  };
  const flip = (type: string) =>
    save({
      ...g,
      always: g.always.includes(type) ? g.always.filter((x) => x !== type) : [...g.always, type],
    });
  const seen = new Map(ran.map((r) => [r.type, r]));
  const left = (all ?? []).filter((x) => !seen.has(x.type));
  const said = (type: string) => {
    const n = seen.get(type)?.n,
      a = asked[type];
    if (n)
      return t(
        `${count(n, lang)} times in 30 days, without asking`,
        `30 günde ${count(n, lang)} kez, sormadan`,
      );
    if (a)
      return a === 1
        ? t('It asked you once', 'Sana bir kez sordu')
        : t(`It asked you ${count(a, lang)} times`, `Sana ${count(a, lang)} kez sordu`);
    return t('Not seen yet', 'Henüz görülmedi');
  };
  const row = (type: string) => (
    <label key={type}>
      <span>
        {nameOf(type, lang)}
        <small>{said(type)}</small>
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 14 }}>
        <small style={{ margin: 0 }}>
          {g.always.includes(type) ? t('Asks me first', 'Önce bana sorar') : ''}
        </small>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={g.always.includes(type)}
          onChange={() => flip(type)}
          aria-label={t(`Ask me before: ${nameOf(type, lang)}`, `Önce bana sor: ${nameOf(type, lang)}`)}
        />
      </span>
    </label>
  );
  if (!all)
    return (
      <div className={s.switches}>
        {[...ran.map((r) => r.type), ...guard.always.filter((x) => !seen.has(x))].map(row)}
        {bad && (
          <p role="alert" className={s.quiet}>
            {bad}
          </p>
        )}
      </div>
    );
  return (
    <div>
      <div className={s.switches}>
        <label>
          <span>
            {t('Ask me when you think I’d say no', 'Hayır diyeceğimi düşündüğünde bana sor')}
            <small>
              {t(
                'Forenod stops your agent only when it is sure of a no. Anything else runs as before.',
                'Forenod ajanını yalnız hayır’dan eminse durdurur. Gerisi eskisi gibi çalışır.',
              )}
            </small>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={g.predicted}
            onChange={() => save({ ...g, predicted: !g.predicted })}
          />
        </label>
        <label>
          <span>
            {t('Ask me now and then, to learn', 'Öğrenmek için ara sıra sor')}
            <small>{t('It picks the calls it is least sure about.', 'En az emin olduklarını seçer.')}</small>
          </span>
          <select value={g.budget} onChange={(e) => save({ ...g, budget: Number(e.target.value) })}>
            {[0, 3, 5, 10, 20].map((n) => (
              <option key={n} value={n}>
                {n ? t(`Up to ${n} a day`, `Günde en çok ${n}`) : t('No', 'Hayır')}
              </option>
            ))}
          </select>
        </label>
      </div>
      {bad && (
        <p role="alert" className={s.quiet} style={{ marginTop: 18 }}>
          {bad}
        </p>
      )}
      {ran.length > 0 && (
        <>
          <h2 className={s.group}>{t('It does these without asking', 'Bunları sormadan yapıyor')}</h2>
          <div className={s.switches}>{ran.map((r) => row(r.type))}</div>
        </>
      )}
      <h2 className={s.group}>{t('Hard to undo', 'Geri alması zor')}</h2>
      <p className={s.groupNote}>
        {t(
          'Forenod never approves these for you. In auto mode your agent may still do them by itself.',
          'Bunları Forenod senin yerine hiç onaylamaz. Otomatik modda ajanın yine de kendiliğinden yapabilir.',
        )}
      </p>
      <div className={s.switches}>
        {left
          .filter((x) => x.hard)
          .reverse()
          .map((x) => row(x.type))}
      </div>
      <details className={s.rest}>
        <summary>{t('Everything else', 'Geri kalanı')}</summary>
        <div className={s.switches}>{left.filter((x) => !x.hard).map((x) => row(x.type))}</div>
      </details>
    </div>
  );
}
