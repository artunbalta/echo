/**
 * The page's one little village. Several parts of the page look at the same walker, the same network and the same
 * point, so there is one worker, started when the first of them is looked at and asleep when none is.
 */
import { useEffect, useSyncExternalStore, type RefObject } from 'react';
import type { LiveReport } from '@echo/brain';
import { SKILL, WEIGHTS } from '@/lib/brain/weights';
import type { Chart } from './chart';
import type { Fan } from './draw';
import type { Frame, FromStreet, Net, ToStreet, Who } from './say';

/** This much of the walker's life is gone through at once, so that there is something to see. */
const HEAD_S = 180;
const TRAIL = 1500;

export interface Street {
  state: 'shut' | 'opening' | 'open' | 'failed';
  chart: Chart | null;
  net: Net | null;
  who: Who;
  /** How long it has watched whoever it is learning. */
  seconds: number;
  fast: boolean;
  report: LiveReport | null;
  /** The curve of whoever it learned before somebody took the walker: shown until theirs has two dots of its own. */
  before: LiveReport['curve'] | null;
  shadow: { at: [number, number]; path: [number, number][]; others: Float32Array | null } | null;
}
/** What changes ten times a second is read by the canvas itself and never goes through the page. */
export const now: {
  frame: Frame | null;
  before: Frame | null;
  at: number;
  fans: Fan[];
  /** x, y, and whose steps they were: 0 theirs, 1 the echo's. */
  trail: { x: number; y: number; echo: boolean }[];
} = { frame: null, before: null, at: 0, fans: [], trail: [] };

const SHUT: Street = { state: 'shut', chart: null, net: null, who: 'other', seconds: 0, fast: true, report: null, before: null, shadow: null };
let state = SHUT, worker: Worker | null = null;
const asking = new Set<() => void>(), looking = new Set<object>(), pictured = new Set<object>();

const put = (next: Partial<Street>) => {
  state = { ...state, ...next };
  asking.forEach((f) => f());
};
const send = (m: ToStreet) => worker?.postMessage(m);

function hear({ data: m }: MessageEvent<FromStreet>) {
  if (m.kind === 'chart') put({ state: 'open', chart: m.chart, net: m.net });
  else if (m.kind === 'failed') close();
  else if (m.kind === 'guess') {
    now.fans.push({ ...m, born: performance.now() });
    if (now.fans.length > 9) now.fans.shift();
  } else if (m.kind === 'frame') {
    const f = m.frame;
    if (now.frame && now.frame.who !== f.who && f.who === 'you' && now.frame.who === 'other') (now.trail.length = 0), (now.fans.length = 0);
    now.before = now.frame;
    now.frame = f;
    now.at = performance.now();
    for (let i = 0; i < f.trail.length; i += 2) now.trail.push({ x: f.trail[i], y: f.trail[i + 1], echo: f.who === 'echo' });
    if (now.trail.length > TRAIL) now.trail.splice(0, now.trail.length - TRAIL);
    if (f.who !== state.who || f.fast !== state.fast || Math.floor(f.seconds) !== Math.floor(state.seconds)) put({ who: f.who, fast: f.fast, seconds: f.seconds });
  } else if (m.kind === 'report') {
    const s = m.shade, had = state.shadow, fresh = !had || (m.report.ticks < (state.report?.ticks ?? 0));
    const path = fresh ? [] : had.path;
    if (s) (path.push(s.at), path.length > 400 && path.splice(0, 1));
    // a new point began (somebody took the walker): what the old one had stays to be shown until the new one has some
    const gone = state.report && m.report.ticks < state.report.ticks ? state.report.curve : null;
    put({
      report: m.report,
      before: gone && gone.n.filter((v) => v > 0).length > 1 ? gone : state.before,
      shadow: s ? { at: s.at, path: [...path], others: s.others ?? had?.others ?? null } : had,
    });
  }
}
function close() {
  worker?.terminate();
  worker = null;
  put({ ...SHUT, state: 'failed' });
}

function open() {
  if (state.state !== 'shut') return;
  put({ state: 'opening' });
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return close();
  }
  worker.onmessage = hear;
  worker.onerror = close;
  send({ kind: 'open', weights: null, url: WEIGHTS, skill: SKILL, head: HEAD_S });
}
const wake = () => send({ kind: 'rest', on: !looking.size || document.hidden });

export const street = {
  become: (who: Who) => send({ kind: 'who', who }),
  want: (x: number, y: number, run: boolean) => send({ kind: 'want', x, y, run }),
  look: (heading: number) => send({ kind: 'look', heading }),
};

export const useStreet = (): Street =>
  useSyncExternalStore(
    (f) => (asking.add(f), () => asking.delete(f)),
    () => state,
    () => SHUT,
  );

/** The village is awake while somebody can see the element; with `picture`, the network's own picture is made too. */
export function useSeen(el: RefObject<HTMLElement | null>, picture = false) {
  useEffect(() => {
    const me = {}, box = el.current;
    if (!box) return;
    const set = (on: boolean) => {
      if (on) looking.add(me), picture && pictured.add(me), open();
      else looking.delete(me), pictured.delete(me);
      wake();
      send({ kind: 'picture', on: pictured.size > 0 });
    };
    const eye = new IntersectionObserver(([e]) => set(e.isIntersecting), { rootMargin: '80px' });
    eye.observe(box);
    document.addEventListener('visibilitychange', wake);
    return () => {
      eye.disconnect();
      document.removeEventListener('visibilitychange', wake);
      set(false);
    };
  }, [el, picture]);
}
