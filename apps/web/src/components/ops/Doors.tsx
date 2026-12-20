'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import s from './Ops.module.css';

/** Opens the next turn. It writes real letters to real people, so it asks first. */
export default function Doors({ lang, waiting }: { lang: Lang; waiting: number }) {
  const t = sayIn(lang);
  const router = useRouter();
  const [n, setN] = useState(0);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const [said, setSaid] = useState('');
  const [code, setCode] = useState('');
  const go = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setBad('');
    try {
      await f();
      router.refresh();
    } catch (x: any) {
      if (x.code === 'sign_in_again' || x.code === 'sign_in')
        return location.assign('/signin?why=again&next=/app/health');
      setBad(oops(x.code, lang, x.message));
    } finally {
      setBusy(false);
    }
  };
  const open = () =>
    go(async () => {
      const r = await ask<{ cohort: number; made: number; waiting: number }>('/admin/invites', { n });
      setN(0);
      setSaid(
        r.made
          ? t(
              `Group ${r.cohort}: ${r.made} letter${r.made === 1 ? '' : 's'} on the way.`,
              `${r.cohort}. grup: ${r.made} mektup yolda.`,
            )
          : t('Nobody is waiting.', 'Bekleyen yok.'),
      );
    });
  const hand = () =>
    go(async () => {
      setCode((await ask<{ codes: string[] }>('/admin/invites', { n: 1, by_hand: true })).codes[0]!);
    });
  const next = [50, 200, 500].filter(
    (x, i) => i === 0 || x <= waiting || (i === 1 ? waiting > 50 : waiting > 200),
  );
  return (
    <div>
      <div className={s.doors}>
        {n ? (
          <>
            <p>
              {t(
                `Write to the next ${Math.min(n, waiting)} on the list now?`,
                `Listedeki sıradaki ${Math.min(n, waiting)} kişiye şimdi yazılsın mı?`,
              )}
            </p>
            <button type="button" className="btn" disabled={busy} onClick={open}>
              {t('Yes, write to them', 'Evet, yaz')}
            </button>
            <button type="button" className="link" onClick={() => setN(0)}>
              {t('Not now', 'Şimdi değil')}
            </button>
          </>
        ) : (
          <>
            {waiting > 0 &&
              next.map((x, i) => (
                <button
                  key={x}
                  type="button"
                  className={i ? 'btn plain' : 'btn'}
                  disabled={busy}
                  onClick={() => {
                    setSaid('');
                    setN(x);
                  }}
                >
                  {waiting <= x
                    ? t(`Let all ${waiting} in`, `${waiting} kişinin hepsini al`)
                    : t(`Let ${x} in`, `${x} kişi al`)}
                </button>
              ))}
            <button type="button" className="link" disabled={busy} onClick={hand}>
              {t('A code to give by hand', 'Elden verilecek bir kod')}
            </button>
          </>
        )}
      </div>
      {code && (
        <div className={s.doors}>
          <span className={s.code}>{code}</span>
          <p>
            {t(
              'It makes one account. Say it, or send the page with it: ',
              'Tek bir hesap açar. Söyle ya da şu sayfayı gönder: ',
            )}
            <code>/signin?code={code}</code>
          </p>
        </div>
      )}
      {said && (
        <p className={s.after} role="status">
          {said}
        </p>
      )}
      {bad && (
        <p className={s.after} role="alert">
          {bad}
        </p>
      )}
    </div>
  );
}
