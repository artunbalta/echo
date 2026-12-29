'use client';

import { useEffect, useRef, useState } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import s from './Life.module.css';

/** The worlds as they are on the desk, filmed (the example's life). It plays while it is looked at. */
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
        <video ref={ref} src="/life/dunyalar.mp4" poster="/life/dunyalar.jpg" width={960} height={566} muted loop playsInline preload="none" onPlay={() => play(true)} onPause={() => play(false)} aria-label={t('Small 3D villages side by side, the same person living the next three months differently in each', 'Yan yana küçük 3B köyler, aynı insan önündeki üç ayı her birinde başka türlü yaşıyor')} />
        <button type="button" onClick={() => { const v = ref.current; if (v) { if (v.paused) void v.play(); else v.pause(); } }}>{on ? t('Pause', 'Durdur') : t('Play', 'Oynat')}</button>
      </div>
      <div className={s.beside}>
        <p>{t('Your next three months, lived ten thousand times, with your people and your habits. What you told goes one way or another. And things nobody tells beforehand happen too: somebody new, a flu, a job that changes, about as often as they happen to people. Step into one and choose for yourself. What you choose teaches it.', 'Önündeki üç ay, senin insanlarınla ve senin huylarınla on bin kez yaşanır. Anlattıkların bir öyle bir böyle gider. Kimsenin önceden anlatamayacağı şeyler de olur: yeni biri, bir grip, değişen bir iş. İnsanların başına ne sıklıkta geliyorsa aşağı yukarı o kadar. İstediğine gir, kararı sen ver. Seçtiklerinden seni öğrenir.')}</p>
        <a className="link" href="/dashboard?ornek#dunyam">{t('Watch them in the example', 'Örnekte canlı izle')}</a>
      </div>
    </section>
  );
}
