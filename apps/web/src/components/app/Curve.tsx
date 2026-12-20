'use client';

import { useEffect, useRef, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import { day as dayOf } from '@/lib/work';
import s from './App.module.css';

/** Right guesses so far, day by day: Forenod as a full line, the situation alone as a broken one. */
export default function Curve({
  days,
  lang,
}: {
  days: { day: string; n: number; right: number; baseline: number }[];
  lang: Lang;
}) {
  const t = sayIn(lang);
  const [at, setAt] = useState<number | null>(null);
  const [W, setW] = useState(1180);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e!.contentRect.width))));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  if (days.length < 2) return null;
  const small = W < 560,
    H = small ? 220 : 270,
    L = 42,
    R = small ? 4 : 158,
    T = small ? 34 : 14,
    B = 30;
  let n = 0,
    a = 0,
    b = 0;
  const pts = days.map((d) => {
    n += d.n;
    a += d.right;
    b += d.baseline;
    return { day: d.day, n, a: a / n, b: b / n, right: a, base: b };
  });
  const lo = Math.min(0.5, Math.floor(Math.min(...pts.map((p) => Math.min(p.a, p.b))) * 10) / 10);
  const x = (i: number) => L + (i / (pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (1 - lo)) * (H - T - B);
  const path = (k: 'a' | 'b') =>
    pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join('');
  const end = pts.at(-1)!;
  let ya = y(end.a),
    yb = y(end.b);
  if (Math.abs(ya - yb) < 18) {
    const m = (ya + yb) / 2;
    const up = end.a >= end.b;
    ya = m + (up ? -10 : 10);
    yb = m + (up ? 10 : -10);
  }
  const pc = (v: number) => (lang === 'tr' ? `%${Math.round(v * 100)}` : `${Math.round(v * 100)}%`);
  const p = at === null ? null : pts[at]!;
  return (
    <figure ref={box}>
      <svg
        className={s.chart}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t(
          `Right so far: ${end.right} of ${end.n}. From the situation alone: ${end.base}.`,
          `Şimdiye kadar ${end.n} kararın ${end.right} tanesi bilindi. Yalnız duruma bakarak: ${end.base}.`,
        )}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const v = ((e.clientX - r.left) / r.width) * W;
          setAt(
            Math.max(0, Math.min(pts.length - 1, Math.round(((v - L) / (W - L - R)) * (pts.length - 1)))),
          );
        }}
        onPointerLeave={() => setAt(null)}
      >
        {[1, (1 + lo) / 2, lo].map((v) => (
          <g key={v}>
            <path d={`M${L} ${y(v)}H${W - R}`} stroke="#000" strokeOpacity={v === lo ? 1 : 0.14} />
            <text className={s.axis} x={L - 8} y={y(v) + 4} textAnchor="end">
              {pc(v)}
            </text>
          </g>
        ))}
        <path d={path('b')} fill="none" stroke="#000" strokeWidth="1.5" strokeDasharray="3 5" />
        <path d={path('a')} fill="none" stroke="#000" strokeWidth="2.6" strokeLinejoin="round" />
        {small ? (
          <>
            <text x={L} y={14} fontWeight="600">
              Forenod {pc(end.a)}
            </text>
            <text x={W - R} y={14} textAnchor="end">
              {t('Situation only', 'Yalnız durum')} {pc(end.b)}
            </text>
          </>
        ) : (
          <>
            <text x={W - R + 12} y={ya + 4} fontWeight="600">
              Forenod {pc(end.a)}
            </text>
            <text x={W - R + 12} y={yb + 4}>
              {t('Situation only', 'Yalnız durum')} {pc(end.b)}
            </text>
          </>
        )}
        <text className={s.axis} x={L} y={H - 8}>
          {dayOf(pts[0]!.day, lang, 'UTC')}
        </text>
        <text className={s.axis} x={W - R} y={H - 8} textAnchor="end">
          {dayOf(end.day, lang, 'UTC')}
        </text>
        {p && at !== null && (
          <g pointerEvents="none">
            <path d={`M${x(at)} ${T}V${H - B}`} stroke="#000" strokeOpacity=".35" />
            <circle cx={x(at)} cy={y(p.a)} r="4.5" />
            <circle cx={x(at)} cy={y(p.b)} r="4" fill="#fff" stroke="#000" strokeWidth="1.5" />
          </g>
        )}
      </svg>
      <figcaption className={s.quiet} style={{ marginTop: 8, minHeight: '1.45em' }}>
        {p
          ? t(
              `${dayOf(p.day, lang, 'UTC')}: ${p.right} of ${p.n} right. The situation alone, ${p.base}.`,
              `${dayOf(p.day, lang, 'UTC')}: ${p.n} kararın ${p.right} tanesi doğru. Yalnız duruma bakarak ${p.base}.`,
            )
          : t(
              'The broken line is somebody who sees the situation, and nothing about you.',
              'Kesikli çizgi yalnız durumu gören, seni hiç tanımayan biri.',
            )}
      </figcaption>
    </figure>
  );
}
