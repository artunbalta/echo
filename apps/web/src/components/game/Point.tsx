'use client';

import { useEffect, useRef, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import { H, LINE, RING, W, mineAt, round, scaleOf, sheet, signs, type Spot } from './map';
import type { Way } from './types';
import s from './Point.module.css';

const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/**
 * The point, and the way it has come. It starts where everybody stands, and each answer pushed it a little, in a direction of its own.
 * Pull the handle back to see which answer did what. A sheet holds only two of its directions, so it can be turned for the next one.
 */
export default function Point({ way, lang }: { way: Way; lang: Lang }) {
  const t = sayIn(lang);
  const { sides } = way;
  const n = way.by.length;
  const sheets = sides.length - 1;
  const from = Math.min(way.since, n - 1);
  // the page is printed with the whole way on it, so that it is there without any script
  const [i, setI] = useState(n);
  const [own, setOwn] = useState(false);
  const [turn, setTurn] = useState({ was: 0, now: 0, on: 1 });
  const el = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const frame = useRef(0);
  const stop = () => clearInterval(timer.current);
  useEffect(() => {
    if (still() || !el.current) return;
    const eye = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        eye.disconnect();
        setI(from);
        let at = from;
        const pace = Math.max(170, Math.min(420, 4200 / (n - from)));
        timer.current = setInterval(() => {
          at++;
          setI(at);
          if (at >= n) stop();
        }, pace);
      },
      { threshold: 0.45 },
    );
    eye.observe(el.current);
    return () => {
      eye.disconnect();
      stop();
      cancelAnimationFrame(frame.current);
    };
  }, [from, n]);
  const turnIt = () => {
    cancelAnimationFrame(frame.current);
    const was = turn.now,
      now = (turn.now + 1) % sheets;
    if (still()) return setTurn({ was: now, now, on: 1 });
    const t0 = performance.now();
    const go = (at: number) => {
      const on = Math.max(0, Math.min(1, (at - t0) / 900));
      setTurn({ was, now, on });
      if (on < 1) frame.current = requestAnimationFrame(go);
    };
    setTurn({ was, now, on: 0 });
    frame.current = requestAnimationFrame(go);
  };

  const k = scaleOf(sides);
  const stood = (side: number, j: number): number => (j ? sides[side]!.m[j - 1]! : 0);
  /** Where each station lies when the sheet has been turned this far from one pair of directions to the next. */
  const lay = (a: [number, number], b: [number, number], angle: number): Spot[] =>
    Array.from({ length: n + 1 }, (_, j) => {
      const [x, y] = [0, 1].map((d) =>
        a[d] === b[d]
          ? stood(b[d]!, j)
          : stood(a[d]!, j) * Math.cos(angle) + stood(b[d]!, j) * Math.sin(angle),
      ) as Spot;
      return [round(W / 2 + x * k), round(H / 2 - y * k)];
    });
  const eased = turn.on < 1 ? (1 - Math.cos(Math.PI * turn.on)) / 2 : 1;
  const to = sheet(turn.now);
  const pts = turn.on < 1 ? lay(sheet(turn.was), to, (eased * Math.PI) / 2) : lay(to, to, 0);
  // the names belong to a sheet: the old ones go as the turn begins, the new ones come as it ends
  const faces = sheet(eased < 0.5 ? turn.was : turn.now);
  const everybody = t('everybody', 'herkes');
  const flat = lay(faces, faces, 0);
  const { start, ends } = signs(
    flat,
    sides[faces[0]]!,
    sides[faces[1]]!,
    everybody,
    from > 0 ? flat[from] : undefined,
  );
  const mine = mineAt(pts, i, from > 0 ? pts[from] : undefined);
  const [ox, oy] = pts[0]!;
  const [x, y] = pts[i]!;
  const far = pts.slice(1).map((p, j) => Math.hypot(p[0] - pts[j]![0], p[1] - pts[j]![1]));
  const gone = far.slice(0, i).reduce((a, b) => a + b, 0);
  const line = `M${pts.map((p) => p.join(' ')).join('L')}`;
  const what = i ? way.by[i - 1] : null;
  const said = i
    ? what
      ? `${what.own ? what.title : `“${what.title}”`}: ${what.chose}`
      : t('One more answer', 'Bir cevap daha')
    : t('Everybody starts here.', 'Herkes buradan başlar.');
  const pushed = i ? way.to[i - 1] : '';
  const quick = own || turn.on < 1 || undefined;
  const name = (d: 0 | 1): string => {
    const z = sides[to[d]]!;
    return z.m.at(-1)! < 0 && z.lo ? z.lo : z.hi;
  };
  return (
    <figure className={s.point} ref={el}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t(
          `The way your point has come, from where everybody stands. Seen from this side it went towards ${name(0)}, and towards ${name(1)}.`,
          `Noktanın geldiği yol, herkesin durduğu yerden başlıyor. Bu yönden bakınca şuraya gitti: ${name(0)}, ${name(1)}.`,
        )}
      >
        <path className={s.axis} d={`M0 ${oy}H${W}M${ox} 0V${H}`} />
        <g className={s.ends} style={{ opacity: Math.abs(2 * eased - 1) }}>
          {ends.map((g) => (
            <text key={g.text.join(' ')} textAnchor={g.side}>
              {g.text.map((x, j) => (
                <tspan key={j} x={g.x} y={g.y + j * LINE}>
                  {x}
                </tspan>
              ))}
            </text>
          ))}
        </g>
        <path className={s.rest} d={line} />
        <path
          className={s.gone}
          data-quick={quick}
          d={line}
          style={{ strokeDasharray: `${gone.toFixed(1)} 4000` }}
        />
        {pts.slice(1).map((p, j) => (
          <circle
            key={j}
            cx={p[0]}
            cy={p[1]}
            r={j + 1 < i ? 2.1 : 1.6}
            className={j < i ? s.stop : s.ahead}
          />
        ))}
        {/* everybody */}
        <path className={s.cross} d={`M${ox - 6} ${oy}h12M${ox} ${oy - 6}v12`} />
        <text
          className={s.name}
          x={start.x}
          y={start.y}
          textAnchor={start.side}
          style={{ opacity: Math.abs(2 * eased - 1) }}
        >
          {everybody}
        </text>
        {/* where the last sitting left it */}
        {from > 0 && <circle className={s.last} cx={pts[from]![0]} cy={pts[from]![1]} r={RING} />}
        <g className={s.you} data-quick={quick} style={{ transform: `translate(${x}px, ${y}px)` }}>
          <circle r="7.500" />
          <text x={round(mine.x - x)} y={round(mine.y - y)} textAnchor={mine.side}>
            {t('you', 'sen')}
          </text>
        </g>
      </svg>
      <input
        type="range"
        min={0}
        max={n}
        step={1}
        value={i}
        aria-label={t('Wind the way back', 'Yolu geri sar')}
        aria-valuetext={pushed ? `${said}. ${t('Towards', 'Yönü')}: ${pushed}` : said}
        onChange={(e) => {
          stop();
          setOwn(true);
          setI(+e.target.value);
        }}
      />
      <figcaption>
        <p>
          <span>{said}</span>
          {pushed && <i aria-hidden="true">→ {pushed}</i>}
        </p>
        {sheets > 1 && (
          <button type="button" onClick={turnIt}>
            <span>{t('Turn it', 'Çevir')}</span>
            <small>
              {turn.now + 1} / {sheets}
            </small>
          </button>
        )}
      </figcaption>
    </figure>
  );
}
