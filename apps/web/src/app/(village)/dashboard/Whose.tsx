import { ChevronsUpDown, LogOut, Settings2, UserRound } from 'lucide-react';
import { DESK, type Me } from '@/lib/desk/plans';
import { useHeld } from './held';

/** Whose desk this is, and the way out of it: under the name, where it is looked for (C174). */
export function Whose({ name, me, sample, guest, settings, leave }: { name: string; me: Me | null; sample: boolean; /** Nobody's: the made-up life, looked at without an account. */ guest: boolean; settings: () => void; leave: () => void }) {
  const { held, hold, at } = useHeld<HTMLDivElement>();
  return (
    <div className="whose" ref={at}>
      <button aria-haspopup="menu" aria-expanded={held} onClick={() => hold(!held)}><span>{name}</span><ChevronsUpDown /></button>
      {held && (
        <div className="whoseMenu" role="menu">
          {me && !sample && <p><b>{me.mail}</b><span>{DESK[me.plan].name}</span></p>}
          <button role="menuitem" onClick={() => { hold(false); settings(); }}><Settings2 />Ayarlar</button>
          {guest && <a role="menuitem" href="/start"><UserRound />Kendi masanı aç</a>}
          {me && <button role="menuitem" onClick={() => { hold(false); leave(); }}><LogOut />Çıkış yap</button>}
        </div>
      )}
    </div>
  );
}
