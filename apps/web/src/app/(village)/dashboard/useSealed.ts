import { useEffect } from 'react';
import { measured } from './measured';
import type { Profile } from './memory';
import { added, close, drafts, followed } from './sealed';

/** Closes what may be closed and opens what is known by now, behind everything else and once a day where nothing was told (C181). Nothing leaves this desk for it. */
export function useSealed(p: Profile, on: boolean, latest: () => Profile, keep: (p: Profile) => void) {
  const day = new Date().toDateString();
  useEffect(() => {
    if (!on || !globalThis.crypto?.subtle) return; let gone = false;
    const wait = setTimeout(() => void (async () => {
      const was = latest(), notes = await Promise.all(drafts(followed(was, Date.now()), Date.now(), measured()).map(close)); if (gone) return;
      const last = latest(), next = added(followed(last, Date.now()), notes); if (next !== last) keep(next);
    })().catch(() => {}), 2500);
    return () => { gone = true; clearTimeout(wait); };
  }, [on, p.hinges, p.deaf, day]); // eslint-disable-line react-hooks/exhaustive-deps
}
