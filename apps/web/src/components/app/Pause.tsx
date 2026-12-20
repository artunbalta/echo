'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from '@/lib/api';
import { sayIn, type Lang } from '@/lib/say';

export default function Pause({ paused, lang, breaker }: { paused: boolean; lang: Lang; breaker?: boolean }) {
  const t = sayIn(lang);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(false);
  const go = async (on: boolean, minutes?: number) => {
    setBusy(true);
    try {
      await ask('/pause', { paused: on, ...(minutes ? { minutes } : {}) });
      setPick(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };
  if (paused)
    return (
      <button type="button" className="btn small" disabled={busy} onClick={() => go(false)}>
        {breaker ? t('I’ve looked. Resume', 'Baktım. Sürdür') : t('Resume', 'Sürdür')}
      </button>
    );
  if (!pick)
    return (
      <button type="button" className="link" onClick={() => setPick(true)}>
        {t('Pause', 'Durdur')}
      </button>
    );
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '4px 20px' }} className="rise">
      <button type="button" className="link" disabled={busy} onClick={() => go(true, 60)}>
        {t('For an hour', 'Bir saat')}
      </button>
      <button type="button" className="link" disabled={busy} onClick={() => go(true, 24 * 60)}>
        {t('For a day', 'Bir gün')}
      </button>
      <button type="button" className="link" disabled={busy} onClick={() => go(true)}>
        {t('Until I say', 'Ben diyene kadar')}
      </button>
      <button type="button" className="link" onClick={() => setPick(false)}>
        {t('Never mind', 'Vazgeç')}
      </button>
    </span>
  );
}
