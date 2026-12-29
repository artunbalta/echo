import { DESK, partOf, renews, share, type Me } from '@/lib/desk/plans';
import { useHeld } from './held';
import { either, locale } from './tongue';

const R = 7, ROUND = 2 * Math.PI * R;
/** What is left of what they can tell, as a ring that empties (C154): in the corner, and in words under the pointer or a press. */
export function Limit({ me, plans, wide = false }: { me: Me; plans: () => void; /** The number beside it, where there is no pointer to ask with. */ wide?: boolean }) {
  const { held, hold, at } = useHeld<HTMLDivElement>(), n = share(me), plan = DESK[me.plan];
  const line = n === null ? either('You have no limit.', 'Kredi sınırın yok.') : n ? either(n + '% of your limit is left.', 'Limitinin ' + partOf(n) + ' kaldı.') : either('Your limit is used up.', 'Limitin bitti.');
  return (
    <div className={'limit' + (held ? ' held' : '') + (n !== null && n <= 10 ? ' low' : '')} ref={at}>
      <button aria-label={line} aria-expanded={held} onClick={() => hold(!held)}>
        <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r={R} /><circle className="left" cx="9" cy="9" r={R} strokeDasharray={ROUND} strokeDashoffset={ROUND * (1 - (n ?? 100) / 100)} /></svg>
        {wide && n !== null && <span>{either(n + '%', '%' + n)}</span>}
      </button>
      <div className="limitSays">
        <b>{line}</b>
        {n !== null && <span>{plan.once ? either('Free tellings are given once.', 'Ücretsiz anlatışlar bir kereye mahsus.') : either('Renews on ' + renews(locale()) + '.', renews(locale()) + ' günü yenilenir.')}</span>}
        {(me.plan === 'free' || me.plan === 'pro') && <button onClick={() => { hold(false); plans(); }}>{either('See the plans', 'Planlara bak')}</button>}
      </div>
    </div>
  );
}
