'use client';

import { useEffect, useRef } from 'react';
import type { Look } from '@forenod/taxonomy';
import { asks, paint, sheet } from './paint';
import s from './Look.module.css';

/** The sheet, drawn in the order things happened. It starts when it comes into sight, and stands still for whoever asked for that. */
export default function Field({ look, label }: { look: Look; label: string }) {
  const el = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = el.current!;
    const box = canvas.parentElement!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const white = asks(look);
    let frame = 0,
      drawn = 0,
      from = 0,
      seen = false,
      width = 0,
      dpr = 1;
    let now = sheet(1, 1, 1);
    const lay = (): void => {
      box.style.height = '';
      const w = box.clientWidth;
      let h = box.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(3, window.devicePixelRatio || 1);
      width = w;
      now = sheet(look.calls, w, h);
      // a short history takes only the room it needs
      if (now.rows * now.step < h * 0.9) box.style.height = `${(h = Math.ceil(now.rows * now.step))}px`;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(canvas.getContext('2d')!, now, white, 0, drawn, 0, 0, dpr);
    };
    const step = (t: number): void => {
      from ||= t;
      const x = Math.min(1, (t - from) / 1500);
      const to = Math.round(look.calls * (1 - (1 - x) ** 2));
      paint(canvas.getContext('2d')!, now, white, drawn, to, 0, 0, dpr);
      drawn = to;
      if (x < 1) frame = requestAnimationFrame(step);
    };
    lay();
    const go = (): void => {
      if (seen) return;
      seen = true;
      if (!still) frame = requestAnimationFrame(step);
      else {
        drawn = look.calls;
        lay();
      }
    };
    const sight = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && go(), {
      threshold: 0.25,
    });
    sight.observe(box);
    const size = new ResizeObserver(() => box.clientWidth !== width && lay());
    size.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      sight.disconnect();
      size.disconnect();
    };
  }, [look]);
  return (
    <div className={s.field} role="img" aria-label={label}>
      <canvas ref={el} aria-hidden="true" />
    </div>
  );
}
