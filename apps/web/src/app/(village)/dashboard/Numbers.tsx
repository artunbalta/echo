import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { Ahead } from './ahead';
import type { Profile } from './memory';
import { advise, type Bundle, type Crowd, type Weighed } from './weigh';
import { Which } from './Which';
import { either, spoken } from './tongue';
import './life/life.css';
import './which.css';

type Lived = { ahead: Ahead; W: Weighed[]; who: Crowd };
/** What people who took the same roads lived in ten years, in numbers and with where it came from (C143). No world of theirs is made of it (C174). */
export default function Numbers({ profile, close }: { profile: Profile; close: () => void }) {
  const [b, setBundle] = useState<Bundle | null>(null), [lived, setLived] = useState<Lived | null>(null), [failed, fail] = useState(false);
  useEffect(() => {
    const stop = new AbortController(), w = new Worker(new URL('./ahead.worker.ts', import.meta.url), { type: 'module', name: spoken('ahead') });
    fetch('/life/yol.json', { signal: stop.signal }).then((r) => (r.ok ? r.json() : Promise.reject(Error('yol')))).then(setBundle).catch(() => { if (!stop.signal.aborted) fail(true); });
    w.onmessage = ({ data }: MessageEvent<Lived & { failed?: boolean }>) => (data.failed || !data.W ? fail(true) : setLived(data)); w.onerror = () => fail(true); w.postMessage({ p: profile, now: Date.now(), whole: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; addEventListener('keydown', key);
    return () => { stop.abort(); w.terminate(); removeEventListener('keydown', key); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div className="lifeFilm numbers">
      <div className="lifeVerdict" role="dialog" aria-modal="true" aria-label={either('What did others live through?', "Başkaları ne yaşadı?")}>
        <button className="lifeClose" onClick={close} aria-label={either('Close', "Kapat")} autoFocus><X /></button>
        {b && lived ? <Which b={b} who={lived.who} W={lived.W} ahead={lived.ahead} advice={lived.W.length > 1 ? advise(b, lived.who, lived.W) : null} /> : <p className="lifeWait">{failed ? either('This reckoning could not be opened.', 'Bu hesap açılamadı.') : either('Counting lives…', 'Hayatlar sayılıyor…')}</p>}
      </div>
    </div>,
    document.body,
  );
}
