'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import s from './Life.module.css';

/** Whatever is in it draws itself when it is first looked at. Without scripts, or where no motion is wanted, it is simply there. */
export default function Drawn({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const e = ref.current; if (!e || matchMedia('(prefers-reduced-motion: reduce)').matches || e.getBoundingClientRect().top < innerHeight * 0.7) return;
    e.dataset.wait = ''; const watch = new IntersectionObserver(([x]) => { if (x.isIntersecting) { delete e.dataset.wait; watch.disconnect(); } }, { threshold: 0.35 }); watch.observe(e); return () => watch.disconnect();
  }, []);
  return <div ref={ref} className={s.drawn + ' ' + className}>{children}</div>;
}
