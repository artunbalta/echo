'use client';

import { useRef, useState } from 'react';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import {
  KINDS,
  OUTCOMES,
  PAGE,
  recordPath,
  recordUrl,
  tell,
  whyText,
  type Asked,
  type Line,
} from '@/lib/events';
import { agentName, clock, count, longDay, nameOf, percent } from '@/lib/work';
import s from './App.module.css';
import r from './Record.module.css';

interface Props {
  lang: Lang;
  tz?: string;
  first: Line[];
  at: Asked;
  facets: { agents: string[]; types: string[] };
  pilot?: boolean;
}
/** The record from the newest line back. Every line can be opened down to its hash. What is asked of it stays in the address. */
export default function Timeline({ lang, tz, first, at, facets, pilot }: Props) {
  const t = sayIn(lang);
  const [f, setF] = useState(at);
  const [rows, setRows] = useState(first);
  const [end, setEnd] = useState(first.length < PAGE);
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState<number | null>(null);
  const [bad, setBad] = useState('');
  const turn = useRef(0);
  const get = async (a: Asked, before: number, keep: Line[]) => {
    const mine = ++turn.current;
    setBusy(true);
    setBad('');
    try {
      const got = await ask<Line[]>(recordPath(a, before));
      if (mine !== turn.current) return;
      setRows([...keep, ...got]);
      setEnd(got.length < PAGE);
    } catch (e: any) {
      if (mine === turn.current) setBad(oops(e.code, lang, e.message));
    } finally {
      if (mine === turn.current) setBusy(false);
    }
  };
  const look = (x: Partial<Asked>) => {
    const a = { ...f, ...x };
    setF(a);
    setOn(null);
    history.replaceState(null, '', recordUrl(a));
    void get(a, 0, []);
  };
  const types = [...new Set([...facets.types, ...f.types])];
  const several = f.types.length > 1;
  const narrowed = !!(f.types.length || f.agent || f.outcome);
  const any = facets.types.length > 0 || narrowed;
  let last = '';
  return (
    <>
      <div className={r.kinds} role="group" aria-label={t('Show', 'Göster')}>
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            aria-pressed={f.show === k.id}
            onClick={() => look({ show: k.id })}
          >
            {k[lang]}
          </button>
        ))}
      </div>
      {any && (
        <div className={r.by}>
          <select
            aria-label={t('Action', 'İş')}
            value={several ? '*' : (f.types[0] ?? '')}
            onChange={(e) =>
              e.target.value !== '*' && look({ types: e.target.value ? [e.target.value] : [] })
            }
          >
            <option value="">{t('Any action', 'Her iş')}</option>
            {several && <option value="*">{f.types.map((x) => nameOf(x, lang)).join(', ')}</option>}
            {types.map((x) => (
              <option key={x} value={x}>
                {nameOf(x, lang)}
              </option>
            ))}
          </select>
          <select
            aria-label={t('Answer', 'Cevap')}
            value={f.outcome}
            onChange={(e) => look({ outcome: e.target.value })}
          >
            <option value="">{t('Any answer', 'Her cevap')}</option>
            {OUTCOMES.filter((o) => !pilot || !o.score).map((o) => (
              <option key={o.id} value={o.id}>
                {o[lang]}
              </option>
            ))}
          </select>
          {(facets.agents.length > 1 || f.agent) && (
            <select
              aria-label={t('Agent', 'Ajan')}
              value={f.agent}
              onChange={(e) => look({ agent: e.target.value })}
            >
              <option value="">{t('Any agent', 'Her ajan')}</option>
              {[...new Set([...facets.agents, ...(f.agent ? [f.agent] : [])])].map((x) => (
                <option key={x} value={x}>
                  {agentName(x)}
                </option>
              ))}
            </select>
          )}
          {narrowed && (
            <button type="button" onClick={() => look({ types: [], agent: '', outcome: '' })}>
              {t('Show everything', 'Hepsini göster')}
            </button>
          )}
        </div>
      )}
      <ol className={r.lines} aria-busy={busy}>
        {rows.map((e) => {
          const d = longDay(e.ts, lang, tz);
          const head = d !== last;
          last = d;
          const note = on === e.n ? noteOf(e, lang) : '';
          return (
            <li key={e.n}>
              {head && <h2 className={r.day}>{d}</h2>}
              <button
                type="button"
                className={r.line}
                aria-expanded={on === e.n}
                onClick={() => setOn(on === e.n ? null : e.n)}
              >
                <time dateTime={e.ts}>{clock(e.ts, lang, tz)}</time>
                <span>{tell(e, lang)}</span>
                <code>{e.hash.slice(0, 8)}</code>
              </button>
              {on === e.n && (
                <div className={`${r.raw} rise`}>
                  {note && <p>{note}</p>}
                  <pre>{JSON.stringify(e.data, null, 2)}</pre>
                  <dl>
                    <dt>{t('Line', 'Satır')}</dt>
                    <dd>{count(e.n, lang)}</dd>
                    <dt>{t('Its hash', 'Özeti')}</dt>
                    <dd>
                      <code>{e.hash}</code>
                    </dd>
                    <dt>{t('The one before', 'Bir önceki')}</dt>
                    <dd>
                      <code>{e.prev}</code>
                    </dd>
                  </dl>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {!rows.length && !busy && (
        <p className={s.quiet} style={{ padding: '22px 0' }}>
          {narrowed
            ? t('Nothing matches.', 'Uyan bir şey yok.')
            : t('Nothing of this kind yet.', 'Bu türden henüz bir şey yok.')}
        </p>
      )}
      {bad && (
        <p role="alert" className={s.quiet}>
          {bad}
        </p>
      )}
      {!end && (
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={() => get(f, rows.at(-1)?.n ?? 0, rows)}
          style={{ marginTop: 16 }}
        >
          {t('Older', 'Daha eski')}
        </button>
      )}
    </>
  );
}
/** What an opened line means, in words, above the line itself. */
function noteOf(e: Line, lang: Lang): string {
  const t = sayIn(lang);
  const d = e.data ?? {};
  const p = d.payload;
  if (e.type === 'prediction.sealed' && e.auto)
    return t(
      'Sealed on your computer, not by our server. Nobody answered this one, so it counts in no score.',
      'Sunucumuzda değil, bilgisayarında mühürlendi. Bunu kimse cevaplamadı, o yüzden hiçbir puana girmez.',
    );
  if (e.type === 'prediction.sealed' && d.sealed_by === 'local')
    return t(
      'Sealed on your computer, not by our server. It counts in your own report, and in no figure we publish.',
      'Sunucumuzda değil, bilgisayarında mühürlendi. Senin raporunda sayılır, yayımladığımız hiçbir rakamda sayılmaz.',
    );
  if (e.type === 'prediction.revealed' && d.hidden)
    return t('You’ll see what it said when the pilot ends.', 'İçinde ne olduğunu pilot bitince göreceksin.');
  if (
    e.type === 'prediction.revealed' &&
    typeof p?.p === 'number' &&
    (p.guess === 'approve' || p.guess === 'reject')
  )
    return [
      t(`${percent(p.p, 'en')} sure you’d say yes.`, `${percent(p.p, 'tr')} ihtimalle evet diyecektin.`),
      ...(e.source.agent === 'baseline' ? [] : whyText(p.why, lang)),
    ].join(' ');
  return '';
}
