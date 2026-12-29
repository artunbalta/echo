import { useEffect, useRef, useState } from 'react';
import type { Profile } from './memory';
import { askReader, nearby, reads } from './nearby';
import { crooked, sheet, straighten, unlooked, type Found } from './straight';

/**
 * The map held against all of what was told (C178), behind every page that brings somebody or something new. It waits until the pages are read, and the months ahead wait for
 * it: they are lived by the right people. Nobody asks for it. The small model of one's own computer has not been tried at this and is
 * not let near it. True while there is something it has not looked at.
 */
export function useStraight(p: Profile, on: boolean, busy: boolean, latest: () => Profile, keep: (p: Profile) => void): boolean {
  const due = on && reads() && !nearby() && crooked(p), [, again] = useState(0), tries = useRef(0);
  useEffect(() => {
    if (!due || busy) return; const ctl = new AbortController(), wait = setTimeout(() => void go().catch(() => { if (ctl.signal.aborted) return; if (++tries.current < 3) again((n) => n + 1); else { tries.current = 0; keep(unlooked(latest(), Date.now())); } }), tries.current ? 8000 : 600);
    async function go() {
      const s = sheet(latest()); if (!s || !s.rows.length) return keep(unlooked(latest(), Date.now()));
      const r = await askReader('dogru', { text: s.told.text, rows: s.rows, lines: s.lines, apart: s.apart, days: s.days, fresh: s.fresh }, ctl.signal); if (!r.ok) throw Error('dogru'); const found = (await r.json()) as Found; if (ctl.signal.aborted) return; tries.current = 0;
      keep(straighten(latest(), found, s, Date.now()));
    }
    return () => { clearTimeout(wait); ctl.abort(); };
  }, [due, busy, p.look?.of, p.items.length, tries.current]); // eslint-disable-line react-hooks/exhaustive-deps
  return due;
}
