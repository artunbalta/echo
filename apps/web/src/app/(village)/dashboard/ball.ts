/** What one asks things of: a small ball of stars, turning slowly and never quite still. Three dimensions on a flat canvas, thirty times a second, and one still picture where movement is not wanted. */
type Star = { x: number; y: number; z: number; /** 1 is the surface. */ far: number; r: number; a: number; at: number; pace: number; hue: number };
const HUES = ['255,214,178', '247,180,137', '233,140,98', '255,244,232', '190,170,235'];
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Smooth noise in space: where the dust gathers and where it thins out. */
function cloud(rand: () => number) { const w = Array.from({ length: 8 }, (_, i) => [...[0, 0, 0].map(() => (rand() - 0.5) * 3.2 * 1.42 ** i), rand() * 6.28, 0.68 ** i]); return (x: number, y: number, z: number) => w.reduce((s, [a, b, c, p, g]) => s + g * Math.sin(a * x + b * y + c * z + p), 0) / 1.9; }

export function stars(n = 1900): Star[] {
  const rand = dice(77), dust = cloud(rand), out: Star[] = [];
  while (out.length < n) {
    const z = rand() * 2 - 1, turn = rand() * 6.283, s = Math.sqrt(1 - z * z), x = s * Math.cos(turn), y = s * Math.sin(turn), d = dust(x, y, z), u = rand();
    // Most of them are the skin of the ball, in drifts; some fill it; a few have come loose.
    const far = u < 0.8 ? 0.97 + 0.05 * rand() : u < 0.93 ? 0.25 + 0.7 * Math.cbrt(rand()) : 1.05 + 0.2 * rand() ** 2; if (u < 0.8 && rand() > Math.max(0.16, 0.42 + 0.62 * d)) continue;
    const big = far > 1.04 ? 0 : rand() ** 16; out.push({ x, y, z, far, r: 0.34 + 0.34 * rand() ** 2 + 1.5 * big, a: (u < 0.8 ? 0.5 : 0.3) + 0.5 * rand(), at: rand() * 6.28, pace: 0.5 + rand() * 1.6, hue: Math.floor(rand() ** 1.8 * HUES.length) });
  }
  return out;
}
/** `t` in seconds, `w` the side of the canvas in its own pixels. A slow swell runs over the skin while the whole ball turns; what is behind is smaller and dimmer. */
export function paint(g: CanvasRenderingContext2D, all: Star[], t: number, w: number) {
  const R = w * 0.345, c = w / 2, k = w / 120, spin = t * 0.24, cs = Math.cos(spin), sn = Math.sin(spin), lean = 0.42 + 0.06 * Math.sin(t * 0.19), cl = Math.cos(lean), sl = Math.sin(lean);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, w); g.globalCompositeOperation = 'lighter';
  for (const [dx, dy, q, h, a] of [[-0.22, -0.24, 1.08, 1, 0.17], [0.28, 0.26, 0.98, 4, 0.13], [0, 0, 1.36, 2, 0.1]]) { const x = c + R * (dx + 0.07 * Math.sin(t * 0.31 + h)), y = c + R * (dy + 0.07 * Math.cos(t * 0.27 + h)), f = g.createRadialGradient(x, y, 0, x, y, R * q); f.addColorStop(0, `rgba(${HUES[h]},${a})`); f.addColorStop(1, `rgba(${HUES[h]},0)`); g.fillStyle = f; g.fillRect(0, 0, w, w); }
  for (const s of all) {
    const swell = Math.sin(t * 0.85 + s.y * 3.1 + s.x * 1.7) + 0.6 * Math.sin(t * 0.52 - s.z * 4.2 + s.y * 2), far = s.far * (1 + 0.035 * swell) + (s.far > 1.04 ? 0.05 * Math.sin(t * s.pace * 0.4 + s.at) : 0), x1 = s.x * cs + s.z * sn, z1 = s.z * cs - s.x * sn, y2 = s.y * cl - z1 * sl, z2 = s.y * sl + z1 * cl, deep = 3.4 / (3.4 - z2 * far), x = c + x1 * far * R * deep, y = c + y2 * far * R * deep, near = (z2 + 1) / 2;
    const lit = Math.min(1, s.a * (0.2 + 0.95 * near ** 1.4) * (0.78 + 0.22 * Math.sin(t * s.pace + s.at)) * (1 + 0.16 * swell)), r = s.r * k * (0.62 + 0.55 * near), h = HUES[s.hue];
    if (s.r > 1.15 && near > 0.35) { const f = g.createRadialGradient(x, y, 0, x, y, r * 4); f.addColorStop(0, `rgba(${h},${(lit * 0.5).toFixed(3)})`); f.addColorStop(1, `rgba(${h},0)`); g.fillStyle = f; g.beginPath(); g.arc(x, y, r * 4, 0, 6.29); g.fill(); }
    g.fillStyle = `rgba(${h},${lit.toFixed(3)})`; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill();
  }
}
/** Starts it on a canvas and gives back how to stop it. */
export function glow(c: HTMLCanvasElement) {
  const g = c.getContext('2d'); if (!g) return () => {}; const w = Math.round(c.clientWidth * Math.min(3, globalThis.devicePixelRatio || 1)); c.width = c.height = w;
  const all = stars(), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let id = 0, last = -99; const go = (ms: number) => { if (ms - last > 32) { last = ms; paint(g, all, ms / 1000, w); } if (!still) id = requestAnimationFrame(go); }; go(0); return () => cancelAnimationFrame(id);
}
