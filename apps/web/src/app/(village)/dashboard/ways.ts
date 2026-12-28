import { useEffect, useRef, useState } from 'react';
import type { createTouchControls } from '@/game/world/touchInput';
import { villagesOf, type V } from './land';
import type { Actor, Shot } from './scenes';
import type { Stage, Village, Window } from './stage';

export type Ways = {
  /** Another one is another village and begins anew. */ key: string; place: Village; home: string; /** The city of the second village, where there is one. */ away?: string; /** Days are shown: with their season and their weather. */ seasons?: boolean; pals: string[]; touch: ReturnType<typeof createTouchControls>; finger: boolean;
  tick: (m: Stage, dt: number) => void; /** What the large window shows. */ main: (m: Stage) => Shot | null; /** The small ones beside it, by name. */ small: () => [string, (m: Stage) => Shot | null][];
  /** Where there is somewhere to go to on foot. */ goals?: (m: Stage) => V[] | null; test?: () => object;
};
/** The machine took the picture away: a phone does it to a page that was left for a while. It is drawn anew when the page is looked at again; taken away twice in a minute, it is said in words instead. */
export function useAgain(fail: () => void) {
  const [n, again] = useState(0), last = useRef(0), waits = useRef<(() => void) | null>(null); useEffect(() => () => waits.current?.(), []);
  return { n, retry: () => { last.current = 0; again((x) => x + 1); }, failed: (e: unknown) => {
    if (!(e instanceof Event) || Date.now() - last.current < 60_000) return fail(); last.current = Date.now(); if (!document.hidden) return again((x) => x + 1);
    const seen = () => { if (document.hidden) return; waits.current?.(); again((x) => x + 1); }; waits.current = () => { document.removeEventListener('visibilitychange', seen); waits.current = null; }; document.addEventListener('visibilitychange', seen);
  } };
}
/** The same village in one large window and a small one for each way of doing something, with the names over whoever is in it (C155, C156). */
export function useWays(o: Ways) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), tiles = useRef(new Map<string, HTMLElement>()), village = useRef<Stage | null>(null), names = useRef<(HTMLElement | null)[]>([]), goals = useRef<(HTMLElement | null)[]>([]), sign = useRef<HTMLElement | null>(null), last = useRef<Shot | null>(null), live = useRef(o); live.current = o;
  const [ready, drawn] = useState(false), [failed, fail] = useState(false), list = o.small().map(([k]) => k).join(), again = useAgain(() => fail(true));
  function show() {
    const m = village.current; if (!m || !stage.current) return;
    const small = live.current.small().flatMap(([k]): Window[] => { const el = tiles.current.get(k); return el ? [{ el, read: () => (m.ready ? (live.current.small().find(([x]) => x === k)?.[1](m) ?? null) : null) }] : []; });
    m.show([...small, { el: stage.current, main: true, read: () => (last.current = m.ready ? live.current.main(m) : null) }]);
  }
  useEffect(() => {
    if (!host.current || !o.key) return; let gone = false, m: Stage | null = null; const el = host.current;
    void import('./stage').then(({ Stage }) => {
      if (gone) return; try { m = village.current = new Stage(el, live.current.place, live.current.away === undefined ? [villagesOf(live.current.home, '')[0], null] : villagesOf(live.current.home, live.current.away), live.current.pals, live.current.touch, live.current.seasons); } catch { fail(true); return; } const s = m; s.onFirst = () => drawn(true); s.onFail = again.failed; s.tick = (dt) => live.current.tick(s, dt); s.onBlank = () => { for (const e of [...names.current, ...goals.current, sign.current]) if (e) e.style.opacity = '0'; };
      s.onMain = (put) => {
        const shot = last.current, box = stage.current!, W = box.clientWidth, H = box.clientHeight, tags: [number, number, number][] = [], heads = [...box.querySelectorAll<HTMLElement>('.worldHead, .worldYear')].map((h) => [h.offsetLeft, h.offsetLeft + h.offsetWidth, h.offsetTop + h.offsetHeight]), move = (e: HTMLElement | null | undefined, p: V | null, up: number, keep = false) => {
          if (!e) return; let shows = !!p, x = 0, y = 0, way = ''; if (p) {
            const q = put(p, up), half = e.offsetWidth / 2 + 10; x = q.ahead ? q.x : W - q.x; y = q.y;
            if (keep) { if (!q.ahead || x < half || x > W - half) way = x < W / 2 ? '‹' : '›'; x = Math.min(W - half, Math.max(half, x)); y = Math.min(H - 60, Math.max(live.current.finger ? 176 : 70, y)); }
            else { shows = q.ahead && x > 0 && x < W && y > 0 && y < H; /* What stands at the top is not written over, and two names never stand on each other. */ if (shows) { for (const [l, r, b] of heads) if (x + half > l && x - half < r && y - e.offsetHeight < b + 4) y = b + 6 + e.offsetHeight; for (const [X, Y, other] of tags) if (Math.abs(X - x) < half + other - 14 && Math.abs(Y - y) < 20) y = Y - 21; tags.push([x, y, half]); } }
          }
          e.style.opacity = shows ? '1' : '0'; if (keep) e.dataset.way = way; if (shows) e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
        };
        const to = live.current.goals?.(s), own = to !== null && to !== undefined && s.body(), at = (who: string) => shot?.cast.find((a) => a.who === who && a.tag), tall = (a?: Actor) => (a?.seat ? 1.55 : 2.05) + (a?.on ?? 0);
        move(names.current[0], own ? own.at : (at('me')?.at ?? null), own ? 2.15 : tall(at('me'))); live.current.pals.forEach((_, i) => move(names.current[i + 1], at('p' + i)?.at ?? null, tall(at('p' + i))));
        const up = shot?.signs[0], e = sign.current; if (e && up && e.textContent !== up.text) e.textContent = up.text; e?.classList.toggle('on', !!up?.on); move(e, to ? null : (up?.at ?? null), up?.up ?? 0); to?.forEach((p, i) => move(goals.current[i], p, 3.4, true));
      };
      show(); if (process.env.NODE_ENV !== 'production' || location.hash === '#test') Object.assign(window, { __choose: { stage: s, last, ...live.current.test?.() } });
    }).catch(() => { if (!gone) fail(true); });
    return () => { gone = true; m?.dispose(); village.current = null; drawn(false); };
  }, [o.key, o.home, o.away, again.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(show, [list, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return { host, stage, village, ready, failed, retry: () => { fail(false); again.retry(); }, name: (i: number) => (el: HTMLElement | null) => { names.current[i] = el; }, goal: (i: number) => (el: HTMLElement | null) => { goals.current[i] = el; }, sign: (el: HTMLElement | null) => { sign.current = el; }, tile: (k: string) => (el: HTMLElement | null) => { if (el) tiles.current.set(k, el); else tiles.current.delete(k); } };
}
