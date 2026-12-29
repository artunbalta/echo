import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ahead, before, lifeMark, lines, monthsFrom, settle, stale, toldOf, unkitted, unlived, type Found, type Kit, type Life } from './hinges';
import { asked, raised, standing } from './asks';
import type { Profile } from './memory';
import { askReader, nearby, reads } from './nearby';
import { whoOf } from './lived';
import { keyOf, mayOf } from './people';
import { may } from './rates';
import { heldOf, plan } from './worlds';

/** `bos`: nothing was told, so there is no world to show. `okuyor`: it is being read. `az`: it was read, and nothing in it is open. `yok`: nobody reads here. `olmadi`: it was tried and did not come through. */
export type Reading = 'bos' | 'az' | 'okuyor' | 'hazir' | 'yok' | 'olmadi';
/**
 * What is open in their life, and the months ahead of it, looked for again behind everything they tell (C174). It waits until the pages
 * themselves have been read, so that several of them told one after another are looked at once. Nobody asks for it.
 */
export function useHinges(p: Profile, on: boolean, busy: boolean, latest: () => Profile, keep: (p: Profile) => void): { state: Reading; again: () => void } {
  const [failed, fail] = useState(''), [n, redo] = useState(0), told = useMemo(() => toldOf(p)?.of ?? '', [p.items, p.fixes]), tries = useRef(new Map<string, number>());
  const month = monthsFrom(Date.now(), 1)[0], due = on && !busy && !!told && reads();
  useEffect(() => {
    if (!due) return; const ctl = new AbortController(), wait = setTimeout(() => void go().catch(() => { if (!ctl.signal.aborted) fail(told); }), 1200);
    async function go() {
      const day = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }), ask = async <T,>(what: 'yol' | 'ay' | 'gun', body: object): Promise<T> => { const r = await askReader(what, body, ctl.signal); if (!r.ok) throw Error(what); return (await r.json()) as T; };
      const at = latest(), all = toldOf(at); if (!all) return;
      if (stale(at, all, Date.now())) {
        // The same words are not sent over and over where nothing comes back of them.
        const t = (tries.current.get(all.of) ?? 0) + 1; tries.current.set(all.of, t); if (t > 3) throw Error('yol');
        const stand = standing(at), found = await ask<Found>('yol', { text: all.text, today: day, open: before(at), ...(nearby() ? {} : { stand: stand.map((a) => a.text), asked: asked(at.items).slice(-60) }) }); if (ctl.signal.aborted) return; const now = latest(), read = { ...now, hinges: settle(now, found, all, Date.now(), (id, side) => heldOf(now, Date.now(), id, side)) };
        // Whoever has read all of it knows best what is missing. The small model of one's own computer is asked that page by page (C175).
        keep(nearby() ? read : raised(read, (found.asks ?? []).map((a) => ({ text: a.text, why: a.why, page: all.at[a.said - 1]?.page })), (found.answered ?? []).flatMap((n) => stand[n - 1]?.id ?? []), Date.now()));
      }
      const then = latest(), text = toldOf(then); if (!then.hinges || !text) return void fail('');
      if (unlived(then, Date.now())) { const life = await ask<Life>('ay', { text: text.text, today: day, open: lines(then.hinges.list) }); if (ctl.signal.aborted) return; const last = latest(); if (last.hinges) keep({ ...last, hinges: { ...last.hinges, life, lived: Date.now() } }); }
      fail('');
      // What their days are made of comes last: the worlds stand by then, and until it is there they are told in plainer words. Where it does not come through nothing is missing, and it is tried again another day.
      const at2 = latest(), p2 = plan(at2, Date.now()), k = 'gun' + new Date().toDateString(); if (!p2 || !at2.hinges || !unkitted(at2, Date.now()) || (tries.current.get(k) ?? 0) > 1) return; tries.current.set(k, (tries.current.get(k) ?? 0) + 1);
      try { const kit = await ask<Omit<Kit, 'at' | 'of'>>('gun', { text: text.text, today: day, open: lines(at2.hinges.list), may: may(whoOf(p2)).map((x) => x.id), close: mayOf(p2.ground, p2.hinges).map((c) => keyOf(c.x.name, c.d.id)).slice(0, 12), names: p2.pals.map((x) => x.name) }); if (ctl.signal.aborted) return; const last = latest(); if (last.hinges) keep({ ...last, hinges: { ...last.hinges, kit: { ...kit, at: Date.now(), of: lifeMark(last.hinges.ground) } } }); } catch { /* told in plainer words */ }
    }
    return () => { clearTimeout(wait); ctl.abort(); };
  }, [due, told, month, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const again = useCallback(() => { fail(''); tries.current.clear(); redo((x) => x + 1); }, []);
  return { again, state: !told ? 'bos' : p.hinges?.of === told && !ahead(p, Date.now()).length ? 'az' : p.hinges?.life && ahead(p, Date.now()).length ? 'hazir' : !reads() ? 'yok' : failed === told ? 'olmadi' : 'okuyor' };
}
