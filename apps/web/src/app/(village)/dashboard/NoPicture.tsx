import { useState, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { canDrawVillage } from '@/lib/canDraw';

/** Whose browser it is, in the two forms the sentences need. On a Mac shutting the window leaves the browser running. */
function browser(): { of: string; it: string } {
  const a = navigator.userAgent, desk = navigator.maxTouchPoints < 2, quit = desk && /Mac/.test(a) ? ' (⌘Q)' : '';
  return desk && /Edg\//.test(a) ? { of: 'Edge’in', it: 'Edge’i tamamen kapatıp' + quit } : desk && /Chrome\//.test(a) ? { of: 'Chrome’un', it: 'Chrome’u tamamen kapatıp' + quit } : { of: 'Tarayıcının', it: 'Tarayıcını tamamen kapatıp' + quit };
}
/**
 * The world could not be drawn: why, and what brings it back (C174). A browser whose graphics went down draws nothing in 3D until it is
 * closed and opened again, and never says so itself.
 */
export function NoPicture({ what = 'Dünyan', again, children }: { what?: string; again: () => void; /** The same in words. */ children?: ReactNode }) {
  const [able] = useState(() => canDrawVillage(true)), b = browser();
  return (
    <div className="worldWait noPicture">
      <div role="status">
        <strong>{able ? what + ' çizilirken durdu.' : b.of + ' 3B çizimi kapanmış.'}</strong>
        <span>{able ? 'Yeniden denersen çoğu zaman gelir.' : `${b.it} yeniden aç, ${what.toLocaleLowerCase('tr-TR')} gelir. Gelmezse ayarlarında grafik hızlandırma kapalıdır.`}</span>
        <button className="solid" onClick={again}><RefreshCw /> Yeniden dene</button>
      </div>
      {children}
    </div>
  );
}
