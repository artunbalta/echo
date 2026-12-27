'use client';

import { useEffect, useRef, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import s from './Life.module.css';

/** The twenty worlds as they are on the desk, filmed (the example's life). It plays while it is looked at. */
export default function Worlds({ lang }: { lang: Lang }) {
  const t = sayIn(lang), ref = useRef<HTMLVideoElement>(null), [on, play] = useState(false);
  useEffect(() => {
    const v = ref.current; if (!v || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) void v.play().catch(() => {}); else v.pause(); }, { threshold: 0.25 }); watch.observe(v); return () => watch.disconnect();
  }, []);
  return (
    <section className={s.part} id="worlds">
      <h2>{t('Then it lives them.', 'Sonra onları yaşar.')}</h2>
      <div className={s.film}>
        <video ref={ref} src="/life/yirmi-dunya.mp4" poster="/life/yirmi-dunya.jpg" width={960} height={570} muted loop playsInline preload="none" onPlay={() => play(true)} onPause={() => play(false)} aria-label={t('Twenty small 3D villages side by side, the same person living a different life in each', 'Yan yana yirmi küçük 3B köy, her birinde aynı insan başka bir hayat yaşıyor')} />
        <button type="button" onClick={() => { const v = ref.current; if (v) { if (v.paused) void v.play(); else v.pause(); } }}>{on ? t('Pause', 'Durdur') : t('Play', 'Oynat')}</button>
      </div>
      <div className={s.beside}>
        <p>{t('Twenty of your likeliest lives go on in one village, each making its own choices, ten years ahead. Step into any of them and choose for yourself. What you choose teaches it.', 'En olası yirmi hayatın aynı köyde yaşanıyor; her biri on yıl boyunca kendi kararlarını veriyor. İstediğine gir, kararı sen ver. Seçtiklerinden seni öğrenir.')}</p>
        <a className="link" href="/dashboard?ornek#dunyam">{t('Watch them in the example', 'Örnekte canlı izle')}</a>
      </div>
    </section>
  );
}
