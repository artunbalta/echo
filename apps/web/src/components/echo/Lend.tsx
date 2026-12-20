'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { day } from '@/lib/work';
import { Copy } from '@/components/Copy';
import { Right } from '@/components/landing/Past';
import p from '@/components/Paper.module.css';
import r from '@/components/app/Settings.module.css';
import m from '@/components/money/Money.module.css';
import type { MyEcho, Scope } from './types';
import s from './Echo.module.css';

const AGAIN = '/signin?why=again&next=%2Fapp%2Fecho';
/** Lending an echo, and changing how it is lent. The yes is to the lines above the button, and to nothing else. */
export default function Lend({ lang, e, tz }: { lang: Lang; e: MyEcho; tz?: string }) {
  const t = sayIn(lang);
  const router = useRouter();
  const lent = e.loan;
  /** when it began to answer: after the days it only kept score, or on the day it was lent */
  const since = lent && !lent.quiet ? (lent.quiet_until ?? lent.made_at) : null;
  const [to, setTo] = useState<Scope>(
    lent
      ? {
          everyone: lent.everyone,
          people: lent.people,
          projects: lent.projects,
          kinds: lent.kinds,
          shows: lent.shows,
          quiet: lent.quiet,
        }
      : { everyone: false, people: [], projects: null, kinds: null, shows: false, quiet: true },
  );
  const [projects, setProjects] = useState((lent?.projects ?? []).join(', '));
  const [handle, setHandle] = useState(e.suggestion);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  /** what was asked makes it wider, so the lines are shown again */ const [more, setMore] = useState(false);
  const [saved, setSaved] = useState(false);
  const change = (x: Partial<Scope>) => {
    setTo((o) => ({ ...o, ...x }));
    setMore(false);
    setSaved(false);
  };
  const scope = (): Scope => {
    const list = projects
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    return { ...to, people: to.everyone ? [] : to.people, projects: list.length ? list.slice(0, 12) : null };
  };
  const send = async (yes: boolean) => {
    setBusy(true);
    setBad('');
    setSaved(false);
    try {
      if (lent) {
        // said only when it was changed: the two weeks may have ended since this page was opened
        const { quiet, ...rest } = scope();
        await ask(
          '/echo',
          {
            ...rest,
            ...(quiet === lent.quiet ? {} : { quiet }),
            ...(yes ? { yes, terms: e.terms.v } : {}),
          },
          'PATCH',
        );
      } else await ask('/echo', { ...scope(), handle, yes: true, terms: e.terms.v });
      setMore(false);
      setSaved(true);
      router.refresh();
    } catch (x: any) {
      if (x.code === 'sign_in_again') return location.assign(AGAIN);
      if (x.code === 'yes_needed') setMore(true);
      else setBad(oops(x.code, lang, x.message));
    } finally {
      setBusy(false);
    }
  };
  const has = (k: string) => !to.kinds || to.kinds.includes(k);
  const tick = (id: string, name: string, on: boolean, flip: () => void, off = false) => (
    <label key={id}>
      {name}
      <input type="checkbox" className="tick" checked={on} disabled={busy || off} onChange={flip} />
    </label>
  );
  return (
    <form
      onSubmit={(x) => {
        x.preventDefault();
        void send(!lent || more);
      }}
    >
      <section className={r.set}>
        <div>
          <h2>{t('Whose agents may ask', 'Kimlerin ajanı sorabilir')}</h2>
          <p>
            {t(
              'Whoever isn’t ticked is told that there is no such echo.',
              'İşaretlemediklerin sorarsa, böyle bir yankı yok denir.',
            )}
          </p>
        </div>
        <div className={m.ticks}>
          {tick(
            'all',
            t('The whole team, whoever joins later too', 'Bütün takım, sonradan gelenler de'),
            to.everyone,
            () => change({ everyone: !to.everyone }),
          )}
          {e.others.map((x) =>
            tick(
              x.id,
              x.name,
              to.everyone || to.people.includes(x.id),
              () =>
                change({
                  people: to.people.includes(x.id)
                    ? to.people.filter((y) => y !== x.id)
                    : [...to.people, x.id],
                }),
              to.everyone,
            ),
          )}
        </div>
      </section>

      <section className={r.set}>
        <div>
          <h2>{t('About what', 'Ne hakkında')}</h2>
          <p>
            {t(
              'Which project it is, the agent that asks says itself. You see it on every question.',
              'Hangi proje olduğunu soran ajan kendisi söyler. Her sorunun yanında görürsün.',
            )}
          </p>
        </div>
        <div>
          <label className={p.field}>
            <span>
              {t(
                'Only for these projects, with commas between them',
                'Yalnız bu projeler için, virgülle ayır',
              )}
            </span>
            <input
              value={projects}
              maxLength={400}
              onChange={(x) => {
                setProjects(x.target.value);
                setMore(false);
                setSaved(false);
              }}
              placeholder={
                e.projects.length
                  ? e.projects.slice(0, 3).join(', ')
                  : t('Empty: every project', 'Boşsa: her proje')
              }
            />
          </label>
          <details className={s.kinds} open={!!lent?.kinds}>
            <summary className="link">
              {to.kinds
                ? t(
                    `Only for ${to.kinds.length} kinds of question`,
                    `Yalnız ${to.kinds.length} tür soru için`,
                  )
                : t('For every kind of question', 'Her tür soru için')}
            </summary>
            <div className={m.ticks} style={{ marginTop: 12 }}>
              {e.kinds.map((k) =>
                tick(k.id, k.name, has(k.id), () => {
                  const now = e.kinds.map((x) => x.id).filter((x) => (x === k.id ? !has(x) : has(x)));
                  if (now.length) change({ kinds: now.length === e.kinds.length ? null : now });
                }),
              )}
            </div>
          </details>
        </div>
      </section>

      <section className={r.set} id="score">
        <div>
          <h2>{t('Score first', 'Önce puan')}</h2>
          <p>
            {t(
              'You and your team see how often it is right before anybody goes by what it says.',
              'Kimse onun dediğine göre davranmadan önce, ne sıklıkta bildiğini sen de takımın da görür.',
            )}
          </p>
        </div>
        <div>
          <ul>
            <li>
              <span>
                {t('For two weeks it only keeps score', 'İki hafta yalnız puan tutsun')}
                <small>
                  {lent?.quiet
                    ? t(
                        `It starts to answer on ${day(lent.quiet_until!, 'en', tz)}. Switch this off and it answers from now on.`,
                        `${day(lent.quiet_until!, 'tr', tz)} günü cevap vermeye başlar. Kapatırsan şimdiden cevap verir.`,
                      )
                    : t(
                        'Every question comes to you, and nobody is told what it would have said.',
                        'Her soru sana gelir, ne diyeceği kimseye söylenmez.',
                      )}
                </small>
              </span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                aria-label={t('For two weeks it only keeps score', 'İki hafta yalnız puan tutsun')}
                checked={to.quiet}
                disabled={busy}
                onChange={() => change({ quiet: !to.quiet })}
              />
            </li>
          </ul>
        </div>
      </section>

      <section className={r.set}>
        <div>
          <h2>{t('On Fridays', 'Cuma günleri')}</h2>
          <p>
            {t(
              'The team’s page counts what it was asked and how often it was right.',
              'Takımın sayfası kaç soru sorulduğunu ve kaçını bildiğini sayar.',
            )}{' '}
            {lent && <Link href="/app/team/friday">{t('See it', 'Sayfayı gör')}</Link>}
          </p>
        </div>
        <div>
          <ul>
            <li>
              <span>
                {t('Admins may read what it got wrong', 'Yöneticiler nerede yanıldığını okuyabilsin')}
                <small>
                  {t(
                    'The question, what it said and what you chose. Off unless you turn it on.',
                    'Soruyu, ne dediğini ve senin ne seçtiğini. Sen açmadıkça kapalı.',
                  )}
                </small>
              </span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                aria-label={t(
                  'Admins may read what it got wrong',
                  'Yöneticiler nerede yanıldığını okuyabilsin',
                )}
                checked={to.shows}
                disabled={busy}
                onChange={() => change({ shows: !to.shows })}
              />
            </li>
          </ul>
        </div>
      </section>

      {!lent && (
        <section className={r.set}>
          <div>
            <h2>{t('The name it is asked by', 'Hangi adla sorulsun')}</h2>
            <p>{t('Agents read it out, so keep it plain.', 'Bunu ajanlar okuyor, sade olsun.')}</p>
          </div>
          <label className={s.name}>
            <span className="hush">{t('Name', 'Ad')}</span>@
            <input
              value={handle}
              onChange={(x) => setHandle(x.target.value.toLowerCase())}
              maxLength={24}
              required
              spellCheck={false}
              autoCapitalize="none"
              autoComplete="off"
            />
          </label>
        </section>
      )}

      {lent && !more && (
        <div className={p.actions} style={{ marginTop: 0, marginBottom: 'clamp(26px, 2.8vw, 44px)' }}>
          <button className="btn" disabled={busy}>
            {t('Save the changes', 'Değişiklikleri kaydet')} <Right />
          </button>
          {saved && <span role="status">{t('Saved.', 'Kaydedildi.')}</span>}
        </div>
      )}
      {lent && bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}

      {since && !more && (
        <section className={r.set} id="back">
          <div>
            <h2>{t('What goes back', 'Geri dönenler')}</h2>
            <p>
              {t(
                'Friday’s page counts the questions. The changes you send back only you can count.',
                'Soruları cuma sayfası sayar. Geri gönderdiğin değişiklikleri yalnız sen sayabilirsin.',
              )}
            </p>
          </div>
          <div className={s.count}>
            <Copy
              lang={lang}
              text={`forenod lookback github --since ${new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(since))}`}
            />
            <p>
              {t(
                `Your echo has answered since ${day(since, 'en', tz)}. This lays the days since beside as many before. It runs your own gh on your own computer, and sends nothing.`,
                `Yankın ${day(since, 'tr', tz)} gününden beri cevap veriyor. Bu, o günden sonrasını öncesindeki o kadar günle yan yana koyar. Kendi gh’nı kendi bilgisayarında çalıştırır, hiçbir şey göndermez.`,
              )}
            </p>
          </div>
        </section>
      )}

      <section className={r.set} id="yes">
        <div className={p.stays}>
          <h2>
            {lent
              ? more
                ? t('This lets it do more.', 'Bu ona daha fazlasını açıyor.')
                : t('What you said yes to', 'Neye evet dedin')
              : t('What you say yes to', 'Neye evet diyorsun')}
          </h2>
          {more && (
            <p>
              {t(
                'So it needs your yes again, to the same lines.',
                'O yüzden aynı satırlara bir kez daha evet demen gerek.',
              )}
            </p>
          )}
        </div>
        <div>
          <ol className={s.yes}>
            {e.terms.lines.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
          {!lent && bad && (
            <p className={p.bad} role="alert">
              {bad}
            </p>
          )}
          {(!lent || more) && (
            <div className={p.actions}>
              <button className="btn" disabled={busy}>
                {lent
                  ? t('Yes, let it', 'Evet, aç')
                  : t('Yes, lend my echo', 'Evet, yankımı ödünç veriyorum')}{' '}
                <Right />
              </button>
            </div>
          )}
        </div>
      </section>
    </form>
  );
}

/** Stopping it takes one press. Taking it back for good takes two. */
export function Stop({ lang, paused }: { lang: Lang; paused: boolean }) {
  const t = sayIn(lang);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [bad, setBad] = useState('');
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setBad('');
    try {
      await f();
      setSure(false);
      router.refresh();
    } catch (x: any) {
      setBad(oops(x.code, lang, x.message));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button
        type="button"
        className="link"
        disabled={busy}
        onClick={() => run(() => ask('/echo', { paused: !paused }, 'PATCH'))}
      >
        {paused ? t('Let it answer again', 'Yeniden cevap versin') : t('Pause it', 'Durdur')}
      </button>
      <button
        type="button"
        className="link"
        disabled={busy}
        onClick={() => (sure ? run(() => ask('/echo', undefined, 'DELETE')) : setSure(true))}
      >
        {sure ? t('Yes, take it back', 'Evet, geri alıyorum') : t('Take it back', 'Geri al')}
      </button>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </>
  );
}
