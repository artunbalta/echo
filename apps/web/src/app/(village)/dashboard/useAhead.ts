import { useEffect, useRef, useState } from 'react';
import type { Ahead } from './ahead';
import type { Profile } from './memory';
import { spoken } from './tongue';

/** Their desk, read in the background for as long as it is open. */
export function useAhead(p: Profile, ready: boolean, sample: boolean): { ahead: Ahead | null } {
  const worker = useRef<Worker | null>(null), [ahead, set] = useState<Ahead | null>(null), [day, setDay] = useState(0);
  useEffect(() => {
    if (!ready) return; const w = (worker.current = new Worker(new URL('./ahead.worker.ts', import.meta.url), { type: 'module', name: spoken('ahead') }));
    w.onmessage = ({ data }: MessageEvent<{ ahead?: Ahead }>) => { if (data.ahead) set(data.ahead); };
    // A new day changes how long ago everything was.
    const t = setInterval(() => setDay(Math.floor(Date.now() / 36e5)), 6e5); return () => { clearInterval(t); w.terminate(); worker.current = null; };
  }, [ready]);
  useEffect(() => { set(null); }, [sample]);
  useEffect(() => {
    if (!ready) return; const t = setTimeout(() => worker.current?.postMessage({ p, now: Date.now() }), 250); return () => clearTimeout(t);
  }, [p.items, p.deaf, ready, sample, day]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ahead };
}
