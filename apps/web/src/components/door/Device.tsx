'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ask } from '@/lib/api';
import { oops } from '@/lib/oops';
import { sayIn, type Lang } from '@/lib/say';
import { Right } from '@/components/landing/Past';
import p from '@/components/Paper.module.css';

const shape = (v: string) => {
  const k = v
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 8);
  return k.length > 4 ? `${k.slice(0, 4)}-${k.slice(4)}` : k;
};
/** The code shown in the terminal. The person compares the two before saying yes. */
export default function Device({ lang, code: given, who }: { lang: Lang; code?: string; who: string }) {
  const t = sayIn(lang);
  const [code, setCode] = useState(shape(given ?? ''));
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const [done, setDone] = useState<boolean | null>(null);
  const answer = async (yes: boolean) => {
    if (busy) return;
    setBusy(true);
    setBad('');
    try {
      await ask('/device/answer', { code, yes });
      setDone(yes);
    } catch (e: any) {
      setBad(oops(e.code, lang, e.message));
    } finally {
      setBusy(false);
    }
  };
  if (done !== null)
    return (
      <div className="rise" role="status">
        <p className={p.says}>
          {done
            ? t('Done. Go back to your terminal.', 'Tamam. Terminaline dön.')
            : t('Nothing was connected.', 'Hiçbir şey bağlanmadı.')}
        </p>
        {done && (
          <div className={p.actions}>
            <Link className="btn" href="/app">
              {t('Open the dashboard', 'Panoyu aç')} <Right />
            </Link>
          </div>
        )}
      </div>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void answer(true);
      }}
    >
      <label className={`${p.field} ${p.code}`}>
        <span>{t('The code in your terminal', 'Terminalindeki kod')}</span>
        <input
          value={code}
          onChange={(e) => setCode(shape(e.target.value))}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="XXXX-XXXX"
          required
          minLength={9}
        />
      </label>
      <div className={p.actions}>
        <button className="btn" disabled={busy || code.length < 9}>
          {t('Yes, this is my terminal', 'Evet, bu benim terminalim')} <Right />
        </button>
        <button
          type="button"
          className="link"
          disabled={busy || code.length < 9}
          onClick={() => answer(false)}
        >
          {t('It isn’t mine', 'Benim değil')}
        </button>
      </div>
      <p className={p.note} style={{ marginTop: 20 }}>
        {t(
          `It will send what your agents ask, and how you answer, to the record of ${who}. It can’t give your agents permission for anything.`,
          `Ajanlarının ne sorduğunu ve senin ne cevapladığını ${who} kaydına yollayacak. Ajanlarına hiçbir konuda izin veremez.`,
        )}
      </p>
      {bad && (
        <p className={p.bad} role="alert">
          {bad}
        </p>
      )}
    </form>
  );
}
