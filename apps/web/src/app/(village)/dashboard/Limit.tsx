import { useEffect, useRef, useState } from 'react';
import { DESK, partOf, renews, share, type Me } from '@/lib/desk/plans';

const R = 7, ROUND = 2 * Math.PI * R;
/** What is left of what they can tell, as a ring that empties (C154): in the corner, and in words under the pointer or a press. */
export function Limit({ me, plans, wide = false }: { me: Me; plans: () => void; /** The number beside it, where there is no pointer to ask with. */ wide?: boolean }) {
  const [held, hold] = useState(false), at = useRef<HTMLDivElement>(null), n = share(me), plan = DESK[me.plan];
  const line = n === null ? 'Kredi sınırın yok.' : n ? 'Limitinin ' + partOf(n) + ' kaldı.' : 'Limitin bitti.';
  useEffect(() => {
    if (!held) return;
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !at.current?.contains(e.target as Node)) hold(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', away);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', away); };
  }, [held]);
  return (
    <div className={'limit' + (held ? ' held' : '') + (n !== null && n <= 10 ? ' low' : '')} ref={at}>
      <button aria-label={line} aria-expanded={held} onClick={() => hold(!held)}>
        <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r={R} /><circle className="left" cx="9" cy="9" r={R} strokeDasharray={ROUND} strokeDashoffset={ROUND * (1 - (n ?? 100) / 100)} /></svg>
        {wide && n !== null && <span>%{n}</span>}
      </button>
      <div className="limitSays">
        <b>{line}</b>
        {n !== null && <span>{plan.once ? 'Ücretsiz anlatışlar bir kereye mahsus.' : renews() + ' günü yenilenir.'}</span>}
        {(me.plan === 'free' || me.plan === 'pro') && <button onClick={() => { hold(false); plans(); }}>Planlara bak</button>}
      </div>
    </div>
  );
}
