'use client';

/**
 * The village on the page, seen from above, with somebody in it. It is the world's own ground and rules and the same
 * network that runs in the 3D world, in a worker of this page: what is drawn is what is happening, not a film of it.
 *
 * At first somebody invented walks. Whoever looks can take the body and walk themselves, and then let go of it: the
 * point learned from them in that time walks on. A guess is only ever shown once the second it was about is over.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as Press } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import { beast, eye, fan, ground, somebody } from './draw';
import { now, street, useSeen, useStreet } from './shared';
import s from './Street.module.css';

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};
const clock = (v: number) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
/** The window looks a little to the south of them, metres: that is where the sea is, and where the words stand. */
const LOWER = 5;
const turn = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export default function Street({ lang }: { lang: Lang }) {
  const t = sayIn(lang);
  const v = useStreet();
  const box = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const cam = useRef({ x: 0, y: 0, set: false, zoom: 12 });
  const held = useRef(new Set<string>()),
    finger = useRef<{ x: number; y: number } | null>(null);
  const [met, setMet] = useState(false);
  useSeen(box);
  const { who, chart } = v;

  useEffect(() => {
    if (!chart) return;
    const el = canvas.current!,
      c = el.getContext('2d')!,
      still = document.createElement('canvas'),
      b = still.getContext('2d')!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0,
      w = 0,
      h = 0,
      d = 1,
      seen = true,
      drawnAt: [number, number] | null = null;
    const view = cam.current,
      EDGE = 0.35;

    const size = () => {
      d = Math.min(2, window.devicePixelRatio || 1);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * d);
      el.height = Math.round(h * d);
      still.width = Math.round(w * d * (1 + 2 * EDGE));
      still.height = Math.round(h * d * (1 + 2 * EDGE));
      view.zoom = Math.max(8, Math.min(13, w / 84));
      drawnAt = null;
    };
    // what does not move is drawn once, somewhat larger than the window, and again when the window has left it
    const still_ = () => {
      const z = view.zoom * d;
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.fillStyle = '#fff';
      b.fillRect(0, 0, still.width, still.height);
      b.setTransform(z, 0, 0, z, still.width / 2 - view.x * z, still.height / 2 - view.y * z);
      ground(b, chart, 1 / view.zoom);
      drawnAt = [view.x, view.y];
    };
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      const f = now.frame;
      if (!seen || !w) return;
      const k = f ? (f.fast || !now.before || calm ? 1 : Math.min(1, (time - now.at) / 100)) : 1,
        o = now.before ?? f;
      const x = f ? o!.x + (f.x - o!.x) * k : chart.centre[0],
        y = f ? o!.y + (f.y - o!.y) * k : chart.centre[1];
      const jump = !view.set || Math.hypot(x - view.x, y + LOWER - view.y) > 60,
        ease = jump ? 1 : f?.fast ? 0.12 : 0.045;
      view.x += (x - view.x) * ease;
      view.y += (y + LOWER - view.y) * ease;
      view.set = !!f;
      const z = view.zoom * d,
        px = 1 / view.zoom;
      if (
        !drawnAt ||
        Math.abs(view.x - drawnAt[0]) * z > (EDGE * el.width) / 1 - 2 ||
        Math.abs(view.y - drawnAt[1]) * z > EDGE * el.height - 2
      )
        still_();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.drawImage(
        still,
        Math.round((drawnAt![0] - view.x) * z - (still.width - el.width) / 2),
        Math.round((drawnAt![1] - view.y) * z - (still.height - el.height) / 2),
      );
      c.setTransform(z, 0, 0, z, el.width / 2 - view.x * z, el.height / 2 - view.y * z);
      if (!f) return;

      // where they have been: a line for somebody's own steps, dots for the echo's, both wearing off
      const T = now.trail,
        n = T.length;
      c.strokeStyle = '#000';
      for (let i = 0; i + 1 < n;) {
        const own = !T[i].echo,
          age = (n - i) / 1500;
        c.globalAlpha = Math.max(0.06, 0.8 * (1 - age) ** 1.6);
        c.lineWidth = (own ? 1.5 : 3.2) * px;
        c.setLineDash(own ? [] : [0.01, 6 * px]);
        c.beginPath();
        c.moveTo(T[i].x, T[i].y);
        let j = i + 1;
        for (; j < n && j <= i + 25 && T[j].echo === T[i].echo; j++) c.lineTo(T[j].x, T[j].y);
        c.stroke();
        i = Math.max(i + 1, j - 1);
      }
      c.setLineDash([]);
      c.globalAlpha = 1;
      for (const g of now.fans) {
        const age = (time - g.born) / 7000;
        if (age < 1) fan(c, g, px, f.fast ? 0.2 : 0.62 * (1 - age) ** 1.4);
      }
      c.globalAlpha = 1;
      for (let i = 0; i + 2 < f.beasts.length; i += 3)
        beast(c, f.beasts[i], f.beasts[i + 1], f.beasts[i + 2], px);
      const P = f.people,
        Q = o!.people.length === P.length ? o!.people : P;
      for (let i = 0; i + 2 < P.length; i += 3)
        somebody(
          c,
          Q[i] + (P[i] - Q[i]) * k,
          Q[i + 1] + (P[i + 1] - Q[i + 1]) * k,
          turn(Q[i + 2], P[i + 2], k),
          px,
        );
      eye(c, x, y, Math.max(0.85, 11 * px), turn(o!.gaze, f.gaze, k), f.seated);
    };
    const eyes = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    eyes.observe(el);
    const watch = new ResizeObserver(size);
    watch.observe(el);
    size();
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      eyes.disconnect();
    };
  }, [chart]);

  /** Where on the ground a place on the window is. */
  const under = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = canvas.current!.getBoundingClientRect(),
      { x, y, zoom } = cam.current;
    return [x + (e.clientX - r.left - r.width / 2) / zoom, y + (e.clientY - r.top - r.height / 2) / zoom];
  };
  const walk = (run = false) => {
    let x = 0,
      y = 0;
    for (const key of held.current) ((x += KEYS[key][0]), (y += KEYS[key][1]));
    if (finger.current && now.frame) {
      const [gx, gy] = under({ clientX: finger.current.x, clientY: finger.current.y }),
        far = Math.hypot(gx - now.frame.x, gy - now.frame.y);
      if (far > 0.7) ((x = (gx - now.frame.x) / far), (y = (gy - now.frame.y) / far), (run ||= far > 14));
    }
    const l = Math.hypot(x, y) || 1;
    street.want(x / l, y / l, run);
  };
  const take = () => {
    if (who === 'you') return;
    street.become('you');
    setMet(true);
    canvas.current?.focus({ preventScroll: true });
  };
  const key = (e: KeyboardEvent) => {
    if (!KEYS[e.code] || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (who !== 'you') take();
    held.current.add(e.code);
    walk(e.shiftKey);
  };
  const keyUp = (e: KeyboardEvent) => {
    if (held.current.delete(e.code)) walk(e.shiftKey);
  };
  const press = (e: Press) => {
    // on a phone the page must still be scrolled with a thumb on the map, until they have said they want to walk
    if (e.pointerType !== 'mouse' && who !== 'you') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (who !== 'you') take();
    finger.current = { x: e.clientX, y: e.clientY };
    walk();
  };
  const move = (e: Press) => {
    if (who !== 'you' || !now.frame) return;
    const [x, y] = under(e);
    if (Math.hypot(x - now.frame.x, y - now.frame.y) > 1)
      street.look(Math.atan2(y - now.frame.y, x - now.frame.x));
    if (finger.current) ((finger.current = { x: e.clientX, y: e.clientY }), walk());
  };
  const leave = () => {
    if (finger.current) ((finger.current = null), walk());
  };
  const drop = () => {
    held.current.clear();
    finger.current = null;
    if (who === 'you') street.want(0, 0, false);
  };
  // a finger that stays put still has to walk round as the ground moves under it
  useEffect(() => {
    if (who !== 'you') return;
    const i = setInterval(() => finger.current && walk(), 120);
    return () => clearInterval(i);
  });

  const time = clock(v.seconds);
  const says =
    v.state === 'failed'
      ? t(
          'The village could not open in this browser. The world itself is one press away.',
          'Köy bu tarayıcıda açılamadı. Dünyanın kendisi bir tık ötede.',
        )
      : !v.chart
        ? t('The village is waking up.', 'Köy uyanıyor.')
        : who === 'other'
          ? t('A network, learning somebody invented.', 'Bir ağ, uydurma birini öğreniyor.')
          : who === 'you'
            ? t('You are walking. It is learning you.', 'Sen yürüyorsun. Seni öğreniyor.')
            : t('You let go. It is walking as you.', 'Bıraktın. Senin yerine, senin gibi yürüyor.');
  return (
    <div className={s.street} ref={box} data-who={who}>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="application"
        aria-label={t('A village from above. Arrow keys walk.', 'Yukarıdan bir köy. Ok tuşlarıyla yürünür.')}
        onKeyDown={key}
        onKeyUp={keyUp}
        onBlur={drop}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={leave}
        onPointerCancel={leave}
        onContextMenu={(e) => who === 'you' && e.preventDefault()}
      />
      <div className={s.hand}>
        <p role="status">{says}</p>
        <p className={s.small}>
          {v.chart && who === 'other' && (
            <>
              <b>{time}</b> ·{' '}
              {t('Petals: its guess. Ring: where they went.', 'Yapraklar: tahmini. Halka: gittiği yer.')}
            </>
          )}
          {who === 'you' && (
            <>
              <b>{time}</b> {t('of you so far.', 'boyunca seni gördü.')}{' '}
              <span className={s.keys}>
                {t(
                  'Arrow keys, or press where you want to go.',
                  'Ok tuşları; ya da gitmek istediğin yere bas.',
                )}
              </span>
              <span className={s.thumb}>
                {t('Hold a finger where you want to go.', 'Gitmek istediğin yere parmağını basılı tut.')}
              </span>
            </>
          )}
          {who === 'echo' && (
            <>
              {t('From ', '')}
              <b>{time}</b> {t('of watching you.', 'boyunca seni izledi.')}
            </>
          )}
        </p>
        <div className={s.acts}>
          {who !== 'you' && (
            <button type="button" onClick={take} disabled={!v.chart}>
              {met ? t('Take it back', 'Geri al') : t('Walk yourself', 'Sen yürü')}
            </button>
          )}
          {who === 'you' && (
            <button type="button" onClick={() => (drop(), street.become('echo'))}>
              {t('Let it play', 'Bırak, o oynasın')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
