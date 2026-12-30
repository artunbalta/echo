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
        <p>{t('Explore your next three months in ten thousand possible worlds. Take a decision back to this week, compare the time each path leaves and reserve a block on your calendar. When you report how it went, your next estimate can draw on it.', 'Önündeki üç ayı on bin olası dünyada keşfet. Bir kararı bu haftaya taşı, iki yolun sana bıraktığı zamanı karşılaştır ve takviminde yer ayır. Nasıl geçtiğini anlattığında bir sonraki süre tahmininde bu deneyimden yararlanabilirsin.')}</p>
        <a className="link" href="/dashboard?ornek#dunyam">{t('Watch them in the example', 'Örnekte canlı izle')}</a>
        <a className="link" href="/dashboard?ornek#hafta">{t('Compare two paths this week', 'Bu hafta iki yolu karşılaştır')}</a>
      </div>
    </section>
  );
}
