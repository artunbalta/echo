import { useEffect, useRef, useState } from 'react';
import { SELF, type Self, type Wish } from './hear';
import type { Ahead } from './ahead';
import type { Profile } from './memory';

/** How far a wish has moved since the person last looked, and what was learned in between. */
export type Moved = Partial<Record<Wish, { from: number; to: number; since: string }>>;
type Kept = { self: Self; at: Partial<Record<Wish, number>>; moved: Moved };
const KEY = 'forenod.ahead.1.';
/** Their desk, read and lived in the background for as long as it is open. */
export function useAhead(p: Profile, ready: boolean, sample: boolean): { ahead: Ahead | null; lives: number; busy: boolean; moved: Moved } {
  const worker = useRef<Worker | null>(null), [ahead, set] = useState<Ahead | null>(null), [lives, count] = useState(0), [busy, working] = useState(true), [moved, move] = useState<Moved>({}), [day, setDay] = useState(0);
  const slot = KEY + (sample ? 'example' : 'self'), current = useRef(slot); current.current = slot;
  useEffect(() => {
    if (!ready) return; const w = (worker.current = new Worker(new URL('./ahead.worker.ts', import.meta.url), { type: 'module' }));
    w.onmessage = ({ data }: MessageEvent<{ ahead?: Ahead; lives?: number; done?: boolean; failed?: boolean }>) => {
      if (data.failed) return working(false); if (data.lives !== undefined) count(data.lives); if (!data.ahead) return;
      set(data.ahead); if (data.done) { working(false); move(compare(current.current, data.ahead)); }
    };
    // A new day changes how long ago everything was.
    const t = setInterval(() => setDay(Math.floor(Date.now() / 36e5)), 6e5); return () => { clearInterval(t); w.terminate(); worker.current = null; };
  }, [ready]);
  useEffect(() => { set(null); move({}); }, [slot]);
  useEffect(() => {
    if (!ready) return; const t = setTimeout(() => { working(true); worker.current?.postMessage({ p, now: Date.now() }); }, 250); return () => clearTimeout(t);
  }, [p.items, p.deaf, ready, slot, day]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ahead, lives, busy, moved };
}
function compare(slot: string, a: Ahead): Moved {
  const at: Kept['at'] = {}; for (const c of a.cards) { const s = a.sums.find((x) => x.road === c.road); if (s && c.road !== 'is') at[c.wish] = c.road === 'kendi' ? s.own[5] : s.total - 1; }
  try {
    const had = JSON.parse(localStorage.getItem(slot) ?? 'null') as Kept | null, moved: Moved = {}, learned = (Object.keys(SELF) as (keyof Self)[]).filter((k) => had && had.self[k] !== a.self[k] && a.self[k] !== undefined).map((k) => SELF[k]!);
    for (const w of Object.keys(at) as Wish[]) { const from = had?.at[w]; if (from !== undefined && learned.length && Math.abs(at[w]! - from) >= 0.02) moved[w] = { from, to: at[w]!, since: learned.slice(0, 2).join(' ve ') }; else if (had?.moved[w] && Math.abs(had.moved[w]!.to - at[w]!) < 0.02) moved[w] = had.moved[w]; }
    localStorage.setItem(slot, JSON.stringify({ self: a.self, at, moved } satisfies Kept)); return moved;
  } catch { return {}; }
}
