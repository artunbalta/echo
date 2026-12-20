'use client';

import { sayIn, type Lang } from '@/lib/say';
import { when } from '@/lib/work';
import s from './App.module.css';
import r from './Settings.module.css';

/** One message, the way it went over the wire. */
export interface Sent {
  at: string;
  to: string;
  type: string;
  sent: any;
}
/** The last messages from this person's computers. The newest one is open, so that nobody has to press to see what a message holds. */
export default function Wire({
  rows,
  now,
  lang,
  tz,
}: {
  rows: Sent[];
  now: string;
  lang: Lang;
  tz?: string;
}) {
  const t = sayIn(lang);
  const what = (x: Sent): string => {
    if (x.type === 'agent.request')
      return x.sent?.events?.[0]?.data?.auto
        ? t('Something I allowed', 'İzin verdiğim bir iş')
        : t('A question', 'Bir soru');
    if (x.type === 'agent.outcome') return t('Your answer', 'Cevabın');
    if (x.type === 'agent.ran') return t('Something it did without asking', 'Sormadan yaptığı bir iş');
    if (x.type === 'agent.context')
      return t('How many, of each kind, in a day', 'Bir günde her türden kaç tane');
    if (x.type === 'guard.asked') return t('Something I made it ask', 'Sordurduğum bir iş');
    return t('What you said of something I allowed', 'İzin verdiğim bir iş için dediğin');
  };
  if (!rows.length)
    return (
      <p className={s.quiet} style={{ marginBottom: 26 }}>
        {t('Nothing has been sent yet.', 'Henüz hiçbir şey gönderilmedi.')}
      </p>
    );
  return (
    <div className={r.wire} data-wire={rows.length}>
      {rows.map((x, i) => (
        <details key={`${x.at}${i}`} open={i === 0}>
          <summary>
            <time dateTime={x.at}>{when(x.at, now, lang, tz)}</time>
            <span>{what(x)}</span>
            <code>{x.to}</code>
          </summary>
          <pre>{JSON.stringify(x.sent, null, 2)}</pre>
        </details>
      ))}
    </div>
  );
}
