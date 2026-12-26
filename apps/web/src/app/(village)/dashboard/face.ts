/** The head one asks things of, as a small drifting cloud of stars rather than a printed grid. Drawn, not animated by the page: one canvas, thirty times a second, and still where movement is not wanted. */
type Star = { x: number; y: number; r: number; a: number; at: number; pace: number; far: number; hue: number };
const HUES = ['255,214,178', '247,180,137', '233,140,98', '255,244,232', '190,170,235'];
const HAZE: [number, number, number, number, number][] = [[95, 110, 120, 2, 0.17], [70, 235, 125, 4, 0.1], [130, 300, 100, 1, 0.13]];
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Smooth noise: where the dust gathers and where it thins out. */
function cloud(rand: () => number) { const w = Array.from({ length: 7 }, (_, i) => [0.012 * 1.55 ** i * (rand() - 0.5) * 4, 0.012 * 1.55 ** i * (rand() - 0.5) * 4, rand() * 6.28, 0.62 ** i]); return (x: number, y: number) => w.reduce((s, [a, b, c, g]) => s + g * Math.sin(a * x + b * y + c), 0) / 2.1; }

/** The outline is 212 wide and 400 high; around it there is room for what drifts off. */
export const FACE = { w: 340, h: 480, x: 92, y: 40 };
export function stars(g: CanvasRenderingContext2D, outline: string, n = 1500): Star[] {
  const p = new Path2D(outline), rand = dice(77), dust = cloud(rand), out: Star[] = []; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const x = rand() * 212, y = rand() * 400; g.lineWidth = 11; const rim = g.isPointInStroke(p, x, y), inside = g.isPointInPath(p, x, y); if (!inside && !rim) continue;
    // Thick along the edge of the face, in drifts inside it, and hollow at the eye.
    const eye = Math.hypot(x - 122, y - 158), d = dust(x, y); if (eye < 24 && eye > 7) continue; if (rand() > (rim ? 0.85 : Math.max(0.1, 0.36 + 0.62 * d))) continue;
    const big = rand() ** 14, far = rand() < (x < 95 - 0.1 * Math.abs(y - 190) ? 0.42 : 0.06) ? 0.08 + 0.92 * rand() ** 1.7 : 0; out.push({ x, y, r: 1.05 + 1.1 * rand() ** 2 + 3.6 * big, a: (rim ? 0.5 : 0.26) + 0.5 * rand(), at: rand() * 6.28, pace: 0.5 + rand() * 1.6, far, hue: Math.floor(rand() ** 1.9 * HUES.length) });
  }
  for (let i = 0; i < 9; i++) { const a = rand() * 6.28, d = rand() * 7; out.push({ x: 122 + Math.cos(a) * d, y: 158 + Math.sin(a) * d, r: 1.6 + rand() * 1.9, a: 0.8, at: rand() * 6.28, pace: 1, far: 0, hue: 3 }); }
  g.restore(); return out;
}
/** `t` in seconds. Everything rides the same slow swell; what is loose rides it further and trails off behind the head. */
export function paint(g: CanvasRenderingContext2D, all: Star[], t: number, k: number) {
  g.setTransform(k, 0, 0, k, FACE.x * k, FACE.y * k); g.clearRect(-FACE.x, -FACE.y, FACE.w, FACE.h); g.globalCompositeOperation = 'lighter';
  // Three faint clouds behind the stars, breathing with them.
  for (const [x, y, q, c, a] of HAZE) { const u = x + 6 * Math.sin(t * 0.31 + y), v = y + 5 * Math.cos(t * 0.27 + x), h = g.createRadialGradient(u, v, 0, u, v, q); h.addColorStop(0, `rgba(${HUES[c]},${(a * (0.85 + 0.15 * Math.sin(t * 0.5 + x))).toFixed(3)})`); h.addColorStop(1, `rgba(${HUES[c]},0)`); g.fillStyle = h; g.fillRect(-FACE.x, -FACE.y, FACE.w, FACE.h); }
  for (const s of all) {
    const swell = Math.sin(t * 0.8 - s.y * 0.017 + s.x * 0.009), side = Math.sin(t * 0.53 + s.y * 0.011 + s.at * 0.25), loose = 1 + s.far * 4, x = s.x + (3.4 * swell + 1.6 * Math.sin(t * s.pace * 0.5 + s.at)) * loose - s.far * (86 + 18 * side), y = s.y + (2.8 * side + 1.4 * Math.cos(t * s.pace * 0.45 + s.at)) * loose + s.far * (34 * Math.sin(s.at) + 22 * Math.sin(s.y * 0.012 + t * 0.21));
    const lit = s.a * (0.74 + 0.26 * Math.sin(t * s.pace + s.at)) * (0.8 + 0.2 * swell) * (1 - 0.7 * s.far), c = HUES[s.hue];
    if (s.r > 3.1) { const h = g.createRadialGradient(x, y, 0, x, y, s.r * 4); h.addColorStop(0, `rgba(${c},${(lit * 0.42).toFixed(3)})`); h.addColorStop(1, `rgba(${c},0)`); g.fillStyle = h; g.beginPath(); g.arc(x, y, s.r * 4, 0, 6.29); g.fill(); }
    g.fillStyle = `rgba(${c},${lit.toFixed(3)})`; g.beginPath(); g.arc(x, y, s.r, 0, 6.29); g.fill();
  }
}
/** Starts it on a canvas and gives back how to stop it. */
export function glow(c: HTMLCanvasElement, outline: string) {
  const g = c.getContext('2d'); if (!g) return () => {}; const k = c.clientWidth / FACE.w, dpr = Math.min(3, globalThis.devicePixelRatio || 1); c.width = Math.round(FACE.w * k * dpr); c.height = Math.round(FACE.h * k * dpr);
  const all = stars(g, outline), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let id = 0, last = -1; const go = (ms: number) => { if (ms - last > 32) { last = ms; paint(g, all, ms / 1000, k * dpr); } if (!still) id = requestAnimationFrame(go); }; go(0); return () => cancelAnimationFrame(id);
}
