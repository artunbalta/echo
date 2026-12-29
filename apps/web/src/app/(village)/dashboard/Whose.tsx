import { ChevronsUpDown, LogOut, Settings2, UserRound } from 'lucide-react';
import { DESK, type Me } from '@/lib/desk/plans';
import { useHeld } from './held';
import { either } from './tongue';
import { worded } from './words';

/** The way out, in the corner at the bottom left (C176): the last thing on the strip, and a line of its own in the drawer of a phone, which has no strip. */
export function Out({ leave, wide = false }: { leave: () => void; wide?: boolean }) {
  return <button className={wide ? 'navItem outLine' : 'outMark'} onClick={leave}><LogOut /><span>{either('Sign out', 'Çıkış yap')}</span></button>;
}

/** Whose desk this is, and the way out of it under the name as well (C174). */
export function Whose({ name, me, sample, guest, settings, leave }: { name: string; me: Me | null; sample: boolean; /** Nobody's: the made-up life, looked at without an account. */ guest: boolean; settings: () => void; leave: () => void }) {
  const { held, hold, at } = useHeld<HTMLDivElement>();
  return (
    <div className="whose" ref={at}>
      <button aria-haspopup="menu" aria-expanded={held} onClick={() => hold(!held)}><span>{name}</span><ChevronsUpDown /></button>
      {held && (
        <div className="whoseMenu" role="menu">
          {me && !sample && <p><b>{me.mail}</b><span>{worded(DESK[me.plan].name)}</span></p>}
          <button role="menuitem" onClick={() => { hold(false); settings(); }}><Settings2 />{either('Settings', 'Ayarlar')}</button>
          {guest && <a role="menuitem" href="/start"><UserRound />{either('Open your own desk', 'Kendi masanı aç')}</a>}
          {me && <button role="menuitem" onClick={() => { hold(false); leave(); }}><LogOut />{either('Sign out', 'Çıkış yap')}</button>}
        </div>
      )}
    </div>
  );
}
