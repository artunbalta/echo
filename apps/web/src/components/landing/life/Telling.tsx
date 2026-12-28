'use client';

import { useEffect, useRef } from 'react';
import { sayIn, type Lang } from '@/lib/say';
import s from './Life.module.css';

type Spot = { id: string; x: number; y: number; en: string; tr: string; at: number; /** Whom it hangs from; "sen" where there is nobody else. */ of?: string; /** Nobody said it: it was worked out. */ thought?: [string, string]; wish?: boolean };
type Line = { at: number; en: string; tr: string };
/** An invented person. What is drawn is what the desk itself made of these five sentences. */
const SAID: Line[] = [
  { at: 0.3, en: 'I grew up in Izmir.', tr: 'İzmir’de büyüdüm.' },
  { at: 2.2, en: 'Selin is my closest friend, from school.', tr: 'Selin liseden, en yakın arkadaşım.' },
  { at: 4.4, en: 'I’m doing a master’s in Copenhagen now.', tr: 'Şimdi Kopenhag’da yüksek lisans yapıyorum.' },
  { at: 6.6, en: 'I met Can here.', tr: 'Can’ı burada tanıdım.' },
  { at: 8.2, en: 'Maybe a PhD. Maybe a company of my own.', tr: 'Belki doktora. Belki kendi şirketim.' },
];
const SPOTS: Spot[] = [
  { id: 'izmir', x: -0.62, y: -0.52, en: 'Izmir', tr: 'İzmir', at: 1.1 },
  { id: 'selin', x: -0.86, y: 0.16, en: 'Selin', tr: 'Selin', at: 2.9, thought: ['izmir', 'selin'] },
  { id: 'kopenhag', x: 0.66, y: -0.5, en: 'Copenhagen', tr: 'Kopenhag', at: 5.4 },
  { id: 'yl', x: 0.06, y: -0.86, en: 'Master’s', tr: 'Yüksek lisans', at: 5.9 },
  { id: 'can', x: 0.9, y: 0.12, en: 'Can', tr: 'Can', at: 7.1, thought: ['kopenhag', 'can'] },
  { id: 'doktora', x: 0.4, y: 0.74, en: 'PhD', tr: 'Doktora', at: 8.7, wish: true },
  { id: 'sirket', x: -0.38, y: 0.76, en: 'A company', tr: 'Kendi şirketi', at: 9.7, wish: true },
];
const MAP_END = 11.4, FOLD = 1.5, LIVES = 6.4, REST = 3.4, WHOLE = MAP_END + FOLD + LIVES + REST;
const ends: [number, string, string][] = [[1, 'Into the PhD', 'Doktoraya kabul aldı'], [3, 'No place this year', 'Bu yıl yer çıkmadı'], [5, 'The company with Can', 'Can’la şirketi kurdu'], [7, 'A job in Copenhagen', 'Kopenhag’da işe girdi'], [9, 'Back to Izmir', 'İzmir’e döndü']], WAYS = 10;
const ease = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
const rand = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** One frame of it. Everything is ink on paper: a line is what was said, a broken line what it worked out by itself. */
export function draw(g: CanvasRenderingContext2D, W: number, H: number, t: number, lang: Lang) {
  const small = W < 520, f = (px: number, w = 400) => `${w} ${px}px "Helvetica Neue", Helvetica, Arial, sans-serif`, say = (x: { en: string; tr: string }) => (lang === 'tr' ? x.tr : x.en), low = H * (small ? 0.16 : 0.14);
  g.clearRect(0, 0, W, H); g.fillStyle = g.strokeStyle = '#000'; g.lineCap = 'round'; g.textBaseline = 'middle';
  const fold = ease((t - MAP_END) / FOLD), years = Math.max(0, t - MAP_END - FOLD), end = Math.max(0, t - (WHOLE - 0.7)) / 0.7;
  g.globalAlpha = 1 - ease(end);
  // What is being said, with the voice beside it.
  const now = SAID.findLast((x) => t >= x.at), top = small ? 18 : 24;
  if (now && fold < 1) {
    const line = say(now), next = SAID[SAID.indexOf(now) + 1]?.at ?? MAP_END - 1, shown = Math.floor(line.length * Math.min(1, (t - now.at) / Math.max(0.5, (next - now.at) * 0.62))), on = shown < line.length; g.globalAlpha = (1 - fold) * (1 - ease(end));
    for (let i = 0; i < 5; i++) { const h = on ? 5 + 13 * Math.abs(Math.sin(t * (7 + i * 1.7) + i)) : 3; g.fillRect(i * 6, top - h / 2, 2.4, h); }
    g.font = f(small ? 17 : 23, 500); g.textAlign = 'left'; g.fillText((lang === 'tr' ? '“' : '“') + line.slice(0, shown) + (on ? '' : '”'), 42, top); g.globalAlpha = 1 - ease(end);
  }
  // The map, and then the same map small, where the ways begin.
  const cx = W / 2 + (W * (small ? 0.055 : 0.05) - W / 2) * fold, cy = (H + low * 0.6) / 2 + ((H + low * 0.2) / 2 - (H + low * 0.6) / 2) * fold, R = 1 - 0.955 * fold, rx = W * (small ? 0.4 : 0.42) * R, ry = (H - low - 30) * 0.47 * R, at = (id: string): [number, number] => { const p = SPOTS.find((x) => x.id === id); return p ? [cx + p.x * rx, cy + p.y * ry] : [cx, cy]; };
  const words = 1 - ease(fold * 1.6);
  for (const p of SPOTS) {
    const k = ease((t - p.at) / 0.6); if (k <= 0) continue; const [x, y] = at(p.id);
    g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + (x - cx) * k, cy + (y - cy) * k); g.stroke();
    if (p.thought) { const d = ease((t - p.at - 0.7) / 0.6), [a, b] = [at(p.thought[1]), at(p.thought[0])]; if (d > 0) { g.setLineDash([3, 5]); g.beginPath(); g.moveTo(...a); g.lineTo(a[0] + (b[0] - a[0]) * d, a[1] + (b[1] - a[1]) * d); g.stroke(); g.setLineDash([]); } }
    const r = (p.wish ? 5.5 : 4.5) * k * (0.45 + 0.55 * R); g.beginPath(); g.arc(x, y, r, 0, 7); if (p.wish) { g.save(); g.fillStyle = '#fff'; g.fill(); g.restore(); g.lineWidth = 1.6; g.stroke(); } else g.fill();
    if (words > 0) { const keep = g.globalAlpha; g.globalAlpha = keep * words * k; g.font = f(small ? 14 : 16); g.textAlign = 'center'; g.fillText(say(p), Math.min(W - g.measureText(say(p)).width / 2 - 2, Math.max(g.measureText(say(p)).width / 2 + 2, x)), y + (p.y < 0 ? -18 : 20)); g.globalAlpha = keep; }
  }
  g.beginPath(); g.arc(cx, cy, 8 - 2 * fold, 0, 7); g.fill();
  if (words > 0) { const keep = g.globalAlpha; g.globalAlpha = keep * words; g.font = f(small ? 15 : 18, 600); g.textAlign = 'center'; g.save(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeText(lang === 'tr' ? 'Sen' : 'You', cx, cy + 25); g.restore(); g.fillText(lang === 'tr' ? 'Sen' : 'You', cx, cy + 25); g.globalAlpha = keep; }
  // Worked out by itself: said once, where the first such line is.
  const note = ease((t - 4) / 0.5) * words; if (note > 0 && t < MAP_END + 1) { const keep = g.globalAlpha; g.globalAlpha = keep * note; g.font = f(small ? 12.5 : 14); g.textAlign = 'left'; g.setLineDash([3, 5]); g.lineWidth = 1; g.beginPath(); g.moveTo(0, H - 10); g.lineTo(30, H - 10); g.stroke(); g.setLineDash([]); g.fillText(lang === 'tr' ? 'söylemedin, kendisi çıkardı' : 'you didn’t say it, it worked it out', 40, H - 10); g.globalAlpha = keep; }
  if (fold < 1) return;
  // The ways it can go. They part at the first thing that is settled, then at the next ones.
  const go = Math.min(1, years / LIVES), x0 = cx + 8, x1 = W * (small ? 0.99 : 0.72), y0 = low + 6, y1 = H - 44, X = (u: number) => x0 + (x1 - x0) * u, last = (i: number) => y0 + ((y1 - y0) * (i + 0.5)) / WAYS;
  const Y = (i: number, u: number) => { const road = i < 4 ? 0 : i < 6 ? 1 : 2, mid = [y0 + (y1 - y0) * 0.22, y0 + (y1 - y0) * 0.52, y0 + (y1 - y0) * 0.82][road], pair = (last(i - (i % 2)) + last(Math.min(WAYS - 1, i - (i % 2) + 1))) / 2, a = ease(u / 0.24), b = ease((u - 0.2) / 0.34), c = ease((u - 0.5 - 0.16 * rand(i >> 1)) / 0.32); return cy + (mid - cy) * a + (pair - mid) * b + (last(i) - pair) * c; };
  for (let i = 0; i < WAYS; i++) {
    g.lineWidth = 0.7 + 2.6 * Math.pow(rand(i + 3), 2.2); g.beginPath(); const n = 70; for (let j = 0; j <= n; j++) { const u = (j / n) * go; j ? g.lineTo(X(u), Y(i, u)) : g.moveTo(X(u), Y(i, u)); } g.stroke(); g.beginPath(); g.arc(X(go), Y(i, go), 3, 0, 7); g.fill();
  }
  g.font = f(small ? 17 : 23, 500); g.textAlign = 'left'; g.globalAlpha *= ease(years / 0.6); g.fillText(lang === 'tr' ? 'Önündeki aylar, her yoldan.' : 'The months ahead, every way.', 0, top);
  g.font = f(small ? 12.5 : 14); for (const y of [0, 5, 10]) if (go * 10 >= y) { g.textAlign = y === 0 ? 'left' : y === 10 && small ? 'right' : 'center'; g.fillText(y === 0 ? (lang === 'tr' ? 'bugün' : 'today') : lang === 'tr' ? y + ' ay sonra' : y + ' months on', X(y / 10), H - 10); }
  if (!small) { g.font = f(15); g.textAlign = 'left'; for (const [i, en, tr] of ends) { const k = ease((years - LIVES + 0.2) / 0.7); if (k > 0) { const keep = g.globalAlpha; g.globalAlpha = keep * k; g.fillText(lang === 'tr' ? tr : en, x1 + 14, last(i)); g.globalAlpha = keep; } } }
  g.globalAlpha = 1;
}
/** What it does, shown once through and again: a voice, the map it makes, and the ways that begin there. Still where somebody asked for no motion. */
export default function Telling({ lang }: { lang: Lang }) {
  const t = sayIn(lang), ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, g = c?.getContext('2d'); if (!c || !g) return;
    let W = 0, H = 0, raf = 0, seen = true, last = 0, at = 0; const still = matchMedia('(prefers-reduced-motion: reduce)');
    const paint = () => draw(g, W, H, still.matches ? WHOLE - 1 : at, lang);
    const size = () => { const r = c.getBoundingClientRect(), d = Math.min(2.5, devicePixelRatio || 1); W = r.width; H = r.height; c.width = Math.round(W * d); c.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); paint(); };
    const step = (n: number) => { raf = 0; const dt = Math.min(0.05, (n - last) / 1000 || 0); last = n; at = (at + dt) % WHOLE; paint(); go(); };
    const go = () => { if (!raf && seen && !document.hidden && !still.matches) raf = requestAnimationFrame(step); };
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }), fit = new ResizeObserver(size), wake = () => { paint(); go(); };
    watch.observe(c); fit.observe(c); document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake); size(); go();
    // A frame can be asked for, so that it can be looked at.
    const to = (e: Event) => { at = (e as CustomEvent<number>).detail; paint(); }; c.addEventListener('at', to);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); fit.disconnect(); document.removeEventListener('visibilitychange', wake); still.removeEventListener('change', wake); c.removeEventListener('at', to); };
  }, [lang]);
  return <canvas ref={ref} className={s.telling} role="img" aria-label={t('Somebody says five sentences about themselves. A map of their people and places draws itself, with broken lines where it worked something out. Then the months ahead of them are lived from it, every way they can go.', 'Biri kendini beş cümleyle anlatıyor. İnsanlarının ve yerlerinin haritası kendiliğinden çiziliyor, söylemediklerini kesik çizgilerle bağlıyor. Sonra önündeki aylar o haritadan, gidebilecekleri her yoldan yaşanıyor.')} />;
}
