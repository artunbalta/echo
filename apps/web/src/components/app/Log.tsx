'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { opens } from '@forenod/record';
import { ask } from '@/lib/api';
import { whyText } from '@/lib/events';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { agentName, clock, longDay, nameOf, outcomeText, percent, when } from '@/lib/work';
import type { Recent } from './Desk';
import s from './App.module.css';

interface Props {
  rows: Recent[];
  now: string;
  lang: Lang;
  tz?: string;
  pilot?: boolean;
  /** a line to open at once: the letters point at one */ show?: string;
}
/** What was decided, newest first. Each line opens to show the seal and checks it here, in the browser. */
export default function Log({ rows, now, lang, tz, pilot, show }: Props) {
  const t = sayIn(lang);
  const router = useRouter();
  const list = useRef<HTMLUListElement>(null);
  const [on, setOn] = useState<string | null>(null);
  const [more, setMore] = useState<Record<string, any>>({});
  const [bad, setBad] = useState('');
  const [told, setTold] = useState<Record<string, string>>({}); // what was said here, before the page has heard of it
  const read = useCallback(
    async (id: string) => {
      setBad('');
      try {
        const d = await ask(`/decisions/${id}`);
        setMore((m) => ({
          ...m,
          [id]: { ...d, holds: d.payload && d.salt ? opens(d.commitment, d.salt, d.payload) : null },
        }));
      } catch (e: any) {
        setBad(oops(e.code, lang, e.message));
      }
    },
    [lang],
  );
  const open = (id: string) => {
    if (on === id) return setOn(null);
    setOn(id);
    if (!more[id]) void read(id);
  };
  useEffect(() => {
    if (!show) return;
    setOn(show);
    void read(show);
    const li = list.current?.querySelector<HTMLElement>(`[data-id="${show}"]`);
    li?.scrollIntoView({ block: 'center' });
    li?.querySelector('button')?.focus({ preventScroll: true });
  }, [show, read]);
  const say = async (id: string, verdict: 'wrong' | 'kept') => {
    setBad('');
    try {
      await ask('/feedback', { request: id, verdict });
      setTold((x) => ({ ...x, [id]: verdict }));
      router.refresh();
    } catch (e: any) {
      setBad(oops(e.code, lang, e.message));
    }
  };
  const sure = (p: number) =>
    t(`${percent(p, 'en')} sure you’d say yes`, `${percent(p, 'tr')} ihtimalle evet diyecektin`);
  const guess = (r: Recent) =>
    r.auto
      ? r.quiet
        ? t('I nodded, quietly', 'Sessizce baş salladım')
        : t('I nodded for you', 'Senin yerine baş salladım')
      : r.status === 'open'
        ? t('Sealed, not answered yet', 'Mühürlü, henüz cevap yok')
        : pilot
          ? ''
          : r.guess
            ? r.guess === 'approve'
              ? t('I guessed yes', 'Evet demiştim')
              : t('I guessed no', 'Hayır demiştim')
            : t('No guess', 'Tahmin yok');
  return (
    <ul className={s.log} ref={list}>
      {rows.map((r) => {
        const d = more[r.id];
        const miss =
          !r.auto && !pilot && r.guess !== null && r.y !== null && (r.guess === 'approve') !== !!r.y;
        const verdict = told[r.id] ?? r.feedback;
        const back = verdict === 'wrong' || verdict === 'reverted';
        const own = d?.sealed_by === 'local';
        const why = whyText(d?.payload?.why, lang);
        return (
          <li key={r.id} data-id={r.id}>
            <button type="button" className={s.one} aria-expanded={on === r.id} onClick={() => open(r.id)}>
              <time dateTime={r.at}>{when(r.at, now, lang, tz)}</time>
              <span>{nameOf(r.type, lang)}</span>
              <span>{miss ? <i>{guess(r)}</i> : guess(r)}</span>
              <span>
                {r.auto
                  ? back
                    ? t('You said that was wrong', 'Yanlıştı dedin')
                    : verdict === 'kept'
                      ? t('You said it was fine', 'Sorun yoktu dedin')
                      : ''
                  : r.status === 'open'
                    ? ''
                    : outcomeText(r.outcome, lang)}
              </span>
              <span aria-hidden="true">{on === r.id ? '−' : '+'}</span>
            </button>
            {on === r.id && (
              <div className={`${s.open} rise`}>
                {r.auto && (
                  <div className={s.say} aria-live="polite">
                    {back ? (
                      <p>
                        {t(
                          'You said that was wrong. I ask about this again.',
                          'Yanlıştı dedin. Bunu yine soruyorum.',
                        )}
                      </p>
                    ) : (
                      <>
                        {verdict === 'kept' ? (
                          <p>{t('You said it was fine.', 'Sorun yoktu dedin.')}</p>
                        ) : (
                          <button type="button" onClick={() => say(r.id, 'kept')}>
                            {t('It was fine', 'Sorun yoktu')}
                          </button>
                        )}
                        <button type="button" onClick={() => say(r.id, 'wrong')}>
                          {t('That was wrong', 'Bu yanlıştı')}
                        </button>
                      </>
                    )}
                  </div>
                )}
                {bad && <p role="alert">{bad}</p>}
                {!d ? (
                  !bad && <p>{t('One moment.', 'Bir saniye.')}</p>
                ) : (
                  <dl>
                    <dt>{t('When', 'Ne zaman')}</dt>
                    <dd>
                      {longDay(r.at, lang, tz)}, {clock(r.at, lang, tz)}, {agentName(r.agent)}
                      {d.project ? `, ${d.project}` : ''}
                    </dd>
                    {(d.text ?? r.shape) && (
                      <>
                        <dt>{t('What left your computer', 'Bilgisayarından çıkan')}</dt>
                        <dd>
                          <code>{d.text ?? r.shape}</code>
                        </dd>
                      </>
                    )}
                    {d.commitment && (
                      <>
                        <dt>
                          {r.auto
                            ? t('Sealed on your computer', 'Bilgisayarında mühürlendi')
                            : own
                              ? t(
                                  'Sealed on your computer, before you answered',
                                  'Sen cevaplamadan, bilgisayarında mühürlendi',
                                )
                              : t('Sealed before you answered', 'Sen cevaplamadan mühürlendi')}
                        </dt>
                        <dd>
                          <code>{d.commitment}</code>
                          {r.auto && (
                            <small>
                              {t(
                                'Not by our server. Nobody answered this one, so it counts in no score.',
                                'Sunucumuzda değil. Bunu kimse cevaplamadı, o yüzden hiçbir puana girmez.',
                              )}
                            </small>
                          )}
                        </dd>
                      </>
                    )}
                    {d.payload && !pilot && (
                      <>
                        <dt>{t('What was inside', 'İçinde ne vardı')}</dt>
                        <dd>{sure(d.payload.p)}</dd>
                      </>
                    )}
                    {why.length > 0 && !pilot && (
                      <>
                        <dt>{t('Why I thought so', 'Neden öyle düşündüm')}</dt>
                        <dd>
                          {why.map((x) => (
                            <span key={x}>{x}</span>
                          ))}
                        </dd>
                      </>
                    )}
                    {d.llm !== null && d.llm !== undefined && !pilot && (
                      <>
                        <dt>{t('Claude, from the situation alone', 'Claude, yalnız duruma bakarak')}</dt>
                        <dd>{sure(d.llm)}</dd>
                      </>
                    )}
                    {d.holds !== null && d.holds !== undefined && (
                      <>
                        <dt>{t('Checked just now, in your browser', 'Şimdi, tarayıcında denetlendi')}</dt>
                        <dd>
                          {d.holds
                            ? t('The seal holds.', 'Mühür sağlam.')
                            : t('The seal does not match.', 'Mühür tutmuyor.')}
                        </dd>
                      </>
                    )}
                    {pilot && d.commitment && r.status !== 'open' && (
                      <>
                        <dt>{t('What was inside', 'İçinde ne vardı')}</dt>
                        <dd>{t('You’ll see when the pilot ends.', 'Pilot bitince göreceksin.')}</dd>
                      </>
                    )}
                    {d.line && (
                      <>
                        <dt>{t('Its place in your record', 'Kaydındaki yeri')}</dt>
                        <dd>{t(`Line ${d.line.n}`, `${d.line.n}. satır`)}</dd>
                      </>
                    )}
                  </dl>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
