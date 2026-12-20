'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from '@/lib/api';
import { outcomeY } from '@forenod/record';
import { sayIn, type Lang } from '@/lib/say';
import { agentName, clock, mayI, outcomeText, wantsTo } from '@/lib/work';
import { Envelope } from '@/components/ink/Head';
import { Faces } from '@/components/landing/Hero';
import { useLive, type Live } from './live';
import s from './App.module.css';

export interface Recent {
  id: string;
  at: string;
  agent: string;
  type: string;
  shape: string | null;
  status: string;
  outcome: string | null;
  guess: string | null;
  y: number | null;
  p: number | null;
  auto: boolean;
  quiet?: boolean;
  feedback: string | null;
  commitment: string | null;
  rehearsal: boolean;
  asked_by: string | null;
  /** only for somebody who sends them */ text?: string | null;
  project?: string | null;
}
interface Item {
  id: string;
  at: string;
  agent: string;
  type: string;
  shape: string | null;
  short: string | null;
  state: 'sealed' | 'plain' | 'opened' | 'auto';
  guess?: string | null;
  y?: number | null;
  outcome?: string | null;
  wrong?: boolean;
  by?: string;
}
const from = (r: Recent): Item => ({
  id: r.id,
  at: r.at,
  agent: r.agent,
  type: r.type,
  shape: r.shape,
  short: r.commitment?.slice(0, 8) ?? null,
  state: r.auto ? 'auto' : r.status === 'open' ? (r.commitment ? 'sealed' : 'plain') : 'opened',
  guess: r.guess,
  y: r.y,
  outcome: r.outcome,
  wrong: r.feedback === 'wrong',
  by: r.asked_by ?? undefined,
});
/** The question is here while it is still open in the terminal. The envelope opens when it has been answered there. */
export default function Desk({
  lang,
  last,
  tz,
  waiting,
  pilot,
}: {
  lang: Lang;
  last: Recent | null;
  tz?: string;
  waiting: boolean;
  /** a sealed pilot: the envelope opens, and what it said is kept back */ pilot?: boolean;
}) {
  const t = sayIn(lang);
  const router = useRouter();
  const [item, setItem] = useState<Item | null>(last ? from(last) : null);
  const [beat, setBeat] = useState(0);
  const [moves, setMoves] = useState<{ them: 'yes' | 'no' | null; you: 'yes' | 'no' | null }>({
    them: null,
    you: null,
  });
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined);
  const now = useRef(item);
  now.current = item;
  const refresh = useCallback(
    (ms = 700) => {
      clearTimeout(soon.current);
      soon.current = setTimeout(() => router.refresh(), ms);
    },
    [router],
  );
  useEffect(() => () => clearTimeout(soon.current), []);
  useEffect(() => {
    if (
      last &&
      (!now.current || last.id === now.current.id || Date.parse(last.at) > Date.parse(now.current.at))
    )
      setItem(from(last));
  }, [last]);
  const nod = (them: 'yes' | 'no' | null, you: 'yes' | 'no' | null) => {
    setMoves({ them, you });
    setBeat((b) => b + 1);
  };
  const up = useLive((live: Live) => {
    const at = new Date().toISOString();
    const m: Live = pilot ? { ...live, guess: null, hit: null } : live;
    if (m.kind === 'sealed')
      setItem({
        id: m.id,
        at,
        agent: m.agent,
        type: m.type,
        shape: m.shape,
        short: m.short,
        state: m.short ? 'sealed' : 'plain',
      });
    if (m.kind === 'check')
      setItem({
        id: m.id,
        at,
        agent: 'mcp',
        type: m.type,
        shape: null,
        short: m.short,
        state: 'sealed',
        by: m.client,
      });
    if (m.kind === 'opened') {
      const y = outcomeY(m.outcome);
      setItem((i) => ({
        ...(i?.id === m.id ? i! : { id: m.id, at, agent: 'claude_code', short: null }),
        type: m.type,
        shape: m.shape ?? null,
        state: 'opened',
        guess: m.guess,
        outcome: m.outcome,
        y,
      }));
      nod(m.guess ? (m.guess === 'approve' ? 'yes' : 'no') : null, y === null ? null : y ? 'yes' : 'no');
    }
    if (m.kind === 'checked') {
      const y = m.outcome === 'approved' ? 1 : 0;
      setItem((i) => ({
        ...(i?.id === m.id ? i! : { id: m.id, at, agent: 'mcp', short: null, shape: null }),
        type: m.type,
        state: 'opened',
        guess: m.guess,
        outcome: m.outcome,
        y,
        by: m.client,
      }));
      nod(m.guess ? (m.guess === 'approve' ? 'yes' : 'no') : null, y ? 'yes' : 'no');
    }
    if (m.kind === 'auto') {
      setItem({ id: m.id, at, agent: m.agent, type: m.type, shape: m.shape, short: null, state: 'auto' });
      nod('yes', null);
    }
    if (m.kind !== 'hello') refresh(m.kind === 'connected' ? 50 : 700);
  });
  const wrong = async () => {
    if (!item) return;
    try {
      await ask('/feedback', { request: item.id, verdict: 'wrong' });
      setItem({ ...item, wrong: true });
      nod(null, 'no');
      refresh(100);
    } catch {
      refresh(0);
    }
  };
  const cap = (x: string) => x.charAt(0).toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : 'en') + x.slice(1);
  const question = item
    ? lang === 'tr'
      ? `${cap(wantsTo(item.type, lang))} istiyor.`
      : item.state === 'auto'
        ? cap(wantsTo(item.type, lang)) + '.'
        : mayI(item.type)
    : waiting
      ? t('Waiting for your agent.', 'Ajanını bekliyorum.')
      : t('Nothing yet.', 'Henüz bir şey yok.');
  const hit = item?.guess != null && item.y != null ? (item.guess === 'approve') === !!item.y : null;
  return (
    <section
      className={s.desk}
      data-live={up}
      aria-label={t('Right now', 'Şu an')}
      data-state={item?.state ?? 'empty'}
    >
      <div className={s.deskTop}>
        <span>{item ? (item.by ?? agentName(item.agent)) : t('Right now', 'Şu an')}</span>
        <time className="num">{item ? clock(item.at, lang, tz) : ''}</time>
      </div>
      <Faces them={moves.them} you={moves.you} beat={beat} className={s.faces} />
      <p className={s.ask} key={`q${item?.id}`}>
        {question}
      </p>
      <code className={s.cmd}>{item?.shape ?? ''}</code>
      <div className={s.slip} aria-live="polite">
        {!item && (
          <span>
            {t(
              'The next thing your agent asks will land here, sealed.',
              'Ajanının soracağı ilk şey buraya mühürlü düşecek.',
            )}
          </span>
        )}
        {item?.state === 'sealed' && (
          <>
            <Envelope />
            <span>{t('My guess is sealed.', 'Tahminim mühürlendi.')}</span>
            <code>{item.short}</code>
          </>
        )}
        {item?.state === 'plain' && <span>{t('Answer it in your terminal.', 'Terminalinde cevapla.')}</span>}
        {item?.state === 'opened' && (
          <>
            <Envelope open />
            <span>
              {item.guess
                ? `${item.guess === 'approve' ? t('I guessed yes.', 'Evet demiştim.') : t('I guessed no.', 'Hayır demiştim.')} `
                : ''}
              {outcomeText(item.outcome, lang)}
              {item.outcome ? '.' : ''}
              {hit === false ? ` ${t('I was wrong.', 'Yanıldım.')}` : ''}
            </span>
          </>
        )}
        {item?.state === 'auto' && (
          <>
            <span>
              {item.wrong
                ? t(
                    'Got it. I ask about this again, and offer it after 15 yeses in a row.',
                    'Anlaşıldı. Bunu yine sorarım, üst üste 15 evetten sonra teklif ederim.',
                  )
                : t('I nodded for you.', 'Senin yerine baş salladım.')}
            </span>
            {!item.wrong && (
              <button type="button" onClick={wrong}>
                {t('That was wrong', 'Bu yanlıştı')}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
