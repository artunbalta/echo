'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { agentName, day, levelText, nameOf, needText, type Need } from '@/lib/work';
import s from './App.module.css';

export interface Standing {
  type: string;
  agent: string;
  level: string;
  grant: {
    id: string;
    since: string;
    /** the projects it is for, by name where one is known; null is all of them */ only:
      (string | null)[] | null;
    status: string;
    expires: string | null;
  } | null;
  /** the agent itself was told not to ask about some of these again */ native: boolean;
  offer: { id: string; level: string } | null;
  muted?: boolean;
  n: number;
  yes: number;
  hits: number;
  of: number;
  /** how many of the same the situation alone would have called */ base: number;
  needs: Need[];
  next: string | null;
  ready: boolean;
  auto: number;
}
interface Props {
  rows: Standing[];
  lang: Lang;
  tz?: string;
  never: string[];
  /** kinds the person never wants to be offered */ mute: string[];
  pilot?: boolean;
  many: boolean;
  /** the practice folder: what was handed over there holds only there, and nothing said about it reaches real work */ practice?: boolean;
}
/** One line for each kind of thing an agent asks about. What has been handed over is black. In a sealed pilot it says nothing about how the guesses go. */
export default function Map({ rows, lang, tz, never, mute, pilot, many, practice }: Props) {
  const t = sayIn(lang);
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [bad, setBad] = useState('');
  const [quiet, setQuiet] = useState(mute);
  const run = async (k: string, f: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(k);
    setBad('');
    try {
      await f();
      router.refresh();
    } catch (e: any) {
      setBad(oops(e.code, lang, e.message));
    } finally {
      setBusy('');
    }
  };
  const back = (id: string) => run(id, () => ask(`/grants/${id}/revoke`, {}));
  const offer = (type: string, no: boolean) =>
    run(type, async () => {
      const list = no ? [...quiet.filter((x) => x !== type), type] : quiet.filter((x) => x !== type);
      await ask('/me/settings', { settings: { never_offer: list } }, 'PATCH');
      setQuiet(list);
    });
  const order = (x: Standing) => (x.grant ? 0 : x.offer ? 1 : never.includes(x.type) ? 3 : 2);
  const sorted = [...rows].sort((a, b) => order(a) - order(b) || b.n - a.n);
  /** Since when, how often lately, where, and until when. */
  const held = (r: Standing): string => {
    const g = r.grant!,
      names = (g.only ?? []).filter((x): x is string => !!x),
      k = g.only?.length ?? 0;
    if (practice)
      return t(
        `Only in that folder. ${r.auto === 1 ? 'Once' : `${r.auto} times`} so far`,
        `Yalnız o klasörde. Şimdiye kadar ${r.auto} kez`,
      );
    return [
      t(
        `Since ${day(g.since, lang, tz)}. ${r.auto === 1 ? 'Once' : `${r.auto} times`} this week`,
        `${day(g.since, lang, tz)} tarihinden beri. Bu hafta ${r.auto} kez`,
      ),
      g.only
        ? names.length === k
          ? t(`Only in ${names.join(', ')}`, `Yalnız ${names.join(', ')} içinde`)
          : t(`Only in ${k} project${k === 1 ? '' : 's'}`, `Yalnız ${k} projede`)
        : '',
      g.expires ? t(`Ends ${day(g.expires, lang, tz)}`, `${day(g.expires, lang, tz)} günü biter`) : '',
    ]
      .filter(Boolean)
      .join('. ');
  };
  return (
    <>
      <div
        className={s.map}
        role="table"
        aria-label={t('What each agent may do', 'Her ajan neyi yapabilir')}
        data-pilot={pilot || undefined}
      >
        <div className={`${s.row} ${s.rowHead}`} role="row">
          <span role="columnheader">{t('Action', 'İş')}</span>
          <span role="columnheader">{t('Now', 'Şu an')}</span>
          <span role="columnheader" data-wide="">
            {t('You said yes', 'Evet dedin')}
          </span>
          {!pilot && (
            <>
              <span role="columnheader" data-wide="">
                {t('I was right', 'Bildim')}
              </span>
              <span role="columnheader" data-wide="">
                {t('Situation alone', 'Yalnız durum')}
              </span>
            </>
          )}
          <span role="columnheader">{pilot ? '' : t('Next', 'Sırada')}</span>
          <span role="columnheader">
            <span className="hush">{t('Change', 'Değiştir')}</span>
          </span>
        </div>
        {sorted.map((r) => {
          const no = never.includes(r.type),
            off = quiet.includes(r.type);
          return (
            <div
              key={`${r.agent}${r.type}`}
              className={s.row}
              role="row"
              data-on={!!r.grant && r.level !== 'paused'}
              data-type={r.type}
            >
              <b role="cell">
                {nameOf(r.type, lang)}
                {many && <small> · {agentName(r.agent)}</small>}
              </b>
              <span role="cell" data-level="">
                {no ? t('Always asks you', 'Hep sana sorar') : levelText(r.level, lang)}
              </span>
              <span role="cell" data-wide="" className="num">
                {r.n ? `${r.yes} / ${r.n}` : '–'}
              </span>
              {!pilot && (
                <>
                  <span role="cell" data-wide="" className="num">
                    {r.of ? `${r.hits} / ${r.of}` : '–'}
                  </span>
                  <span role="cell" data-wide="" className="num">
                    {r.of ? `${r.base} / ${r.of}` : '–'}
                  </span>
                </>
              )}
              <small role="cell" data-needs="">
                {no
                  ? t('Never on its own', 'Asla kendi başına')
                  : r.grant && pilot && r.level === 'paused'
                    ? t('Rests until the pilot ends', 'Pilot bitene kadar bekliyor')
                    : r.grant
                      ? held(r)
                      : pilot
                        ? ''
                        : r.offer
                          ? t('Ready. I have a question for you', 'Hazır. Sana bir sorum var')
                          : off
                            ? t('You asked me not to offer this', 'Bunu önermememi istedin')
                            : needText(r.needs, r.next, lang, r)}
                {r.native && !no && !pilot && (
                  <>
                    {' '}
                    {t(
                      `You also told ${agentName(r.agent)} not to ask about some of these, so I do not see them.`,
                      `Bunların bazılarını sormamasını ${agentName(r.agent)} içinde de söyledin, onları görmüyorum.`,
                    )}
                  </>
                )}
              </small>
              <span role="cell">
                {r.grant ? (
                  <button type="button" disabled={busy === r.grant.id} onClick={() => back(r.grant!.id)}>
                    {t('Take it back', 'Geri al')}
                  </button>
                ) : no || pilot || (practice && !r.offer) ? (
                  ''
                ) : r.offer ? (
                  <Link href={`/app/offers/${r.offer.id}`}>{t('See the offer', 'Teklifi gör')}</Link>
                ) : (
                  <button
                    type="button"
                    disabled={busy === r.type}
                    onClick={() => offer(r.type, !off)}
                    aria-label={`${nameOf(r.type, lang)}: ${off ? t('offer it again', 'yine öner') : t('never offer this', 'bunu önerme')}`}
                  >
                    {off ? t('Offer it again', 'Yine öner') : t('Never offer this', 'Bunu önerme')}
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
      {bad && (
        <p className={s.quiet} role="alert" style={{ marginTop: 12 }}>
          {bad}
        </p>
      )}
    </>
  );
}
