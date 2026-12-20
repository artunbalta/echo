/**
 * The village in ink: black houses and a black sea on white ground, as on an old plan. Nothing here knows anything; it
 * draws what the worker says is there.
 */
import { A, WAYS } from '@echo/brain';
import type { Chart } from './chart';

type Ink = CanvasRenderingContext2D;

/** Everything that does not move. The context is already in metres, `px` is one pixel in them. */
export function ground(c: Ink, m: Chart, px: number): void {
  c.fillStyle = '#fff';
  c.strokeStyle = '#000';
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // the sea, and its lines, white on it
  const line = (l: Float32Array) => l.forEach((v, i) => i % 2 || (i ? c.lineTo(v, l[i + 1]) : c.moveTo(v, l[1])));
  c.fillStyle = '#000';
  c.beginPath();
  for (const l of m.sea) line(l), c.closePath();
  c.fill('evenodd');
  c.strokeStyle = '#fff';
  c.lineWidth = 0.9 * px;
  c.beginPath();
  for (const l of m.waves) line(l);
  c.stroke();
  c.strokeStyle = '#000';

  // where people have worn the ground
  c.lineWidth = 1.6 * px;
  c.setLineDash([0.01, 1.05]);
  c.beginPath();
  for (const [x1, y1, x2, y2] of m.paths) c.moveTo(x1, y1), c.lineTo(x2, y2);
  c.stroke();
  c.setLineDash([]);

  c.lineWidth = 0.8 * px;
  for (const [x, y, at, long, wide] of m.fields) {
    c.save();
    c.translate(x, y);
    c.rotate(at);
    c.beginPath();
    const n = Math.max(2, Math.round(wide / 1.3));
    for (let i = 0; i <= n; i++) c.moveTo(-long / 2, (i / n - 0.5) * wide), c.lineTo(long / 2, (i / n - 0.5) * wide);
    c.stroke();
    c.restore();
  }
  if (m.dock) {
    const [x1, y1, x2, y2] = m.dock, d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d;
    c.lineWidth = 2;
    c.lineCap = 'butt';
    c.strokeStyle = '#fff';
    c.beginPath(), c.moveTo(x1, y1), c.lineTo(x2, y2), c.stroke();
    c.strokeStyle = '#000';
    c.lineWidth = 0.9 * px;
    c.beginPath();
    for (const s of [-1, 1]) c.moveTo(x1 - uy * s, y1 + ux * s), c.lineTo(x2 - uy * s, y2 + ux * s);
    for (let k = 0.8; k < d; k += 0.8) c.moveTo(x1 + ux * k - uy, y1 + uy * k + ux), c.lineTo(x1 + ux * k + uy, y1 + uy * k - ux);
    c.stroke();
    c.lineCap = 'round';
  }
  c.lineWidth = 0.9 * px;
  c.beginPath();
  for (const [x, y] of m.graves) c.moveTo(x - 0.35, y), c.lineTo(x + 0.35, y), c.moveTo(x, y - 0.55), c.lineTo(x, y + 0.7);
  c.stroke();

  // what is low and what is stone
  c.beginPath();
  for (let i = 0; i < m.low.length; i += 2) {
    const x = m.low[i], y = m.low[i + 1];
    for (const a of [-0.5, 0, 0.5]) c.moveTo(x, y), c.lineTo(x + Math.sin(a) * 0.55, y - Math.cos(a) * 0.55);
  }
  c.stroke();
  c.fillStyle = '#fff';
  c.beginPath();
  for (let i = 0; i < m.stones.length; i += 2) c.moveTo(m.stones[i] + 0.42, m.stones[i + 1]), c.arc(m.stones[i], m.stones[i + 1], 0.42, 0, 5.2);
  c.stroke();

  // trees, each with its own shade
  c.lineWidth = px;
  for (let i = 0; i < m.trees.length; i += 3) {
    const x = m.trees[i], y = m.trees[i + 1], r = m.trees[i + 2];
    c.beginPath(), c.arc(x, y, r, 0, 2 * Math.PI), c.fill(), c.stroke();
    c.beginPath(), c.arc(x, y, r * 0.62, -0.5, 1.9), c.stroke();
  }

  // houses: solid, with the ridge and the door left white
  for (const [x, y, cos, sin, along, across] of m.houses) {
    c.save();
    c.transform(cos, sin, -sin, cos, x, y);
    c.fillStyle = '#000';
    c.fillRect(-along, -across, 2 * along, 2 * across);
    c.strokeStyle = '#fff';
    c.lineWidth = 1.1 * px;
    c.beginPath(), c.moveTo(0, -across), c.lineTo(0, across), c.stroke();
    c.fillStyle = '#fff';
    c.fillRect(along - 0.32, -0.55, 0.4, 1.1);
    c.restore();
  }
  c.strokeStyle = '#000';
  c.fillStyle = '#000';
  for (const [x, y, at] of m.benches) {
    c.lineWidth = 0.5;
    c.lineCap = 'butt';
    c.beginPath(), c.moveTo(x - Math.cos(at) * 1.15, y - Math.sin(at) * 1.15), c.lineTo(x + Math.cos(at) * 1.15, y + Math.sin(at) * 1.15), c.stroke();
  }
  c.lineCap = 'round';
  const [wx, wy] = m.well;
  c.fillStyle = '#fff';
  c.lineWidth = 0.34;
  c.beginPath(), c.arc(wx, wy, 1.15, 0, 2 * Math.PI), c.fill(), c.stroke();
  c.fillStyle = '#000';
  c.beginPath(), c.arc(wx, wy, 0.5, 0, 2 * Math.PI), c.fill();
}

/** A guess, left where it was made: how likely each way had looked for the next second, and where they then were. */
export interface Fan {
  x: number;
  y: number;
  heading: number;
  p: Float32Array;
  /** Where the body really was a second later. */
  to: [number, number] | null;
  /** When it was drawn, ms. */
  born: number;
}
const REACH = 4.4;
export function fan(c: Ink, f: Fan, px: number, strength: number): void {
  const half = (Math.PI / WAYS) * 0.86;
  c.save();
  c.translate(f.x, f.y);
  c.rotate(f.heading);
  c.globalAlpha = strength;
  c.fillStyle = '#000';
  c.beginPath();
  for (let w = 0; w < WAYS; w++) {
    const p = f.p[1 + w] + f.p[1 + WAYS + w];
    if (p < 0.006) continue;
    const a = (w * 2 * Math.PI) / WAYS, r = REACH * Math.sqrt(p);
    c.moveTo(0, 0);
    c.arc(0, 0, r, a - half, a + half);
    c.closePath();
  }
  c.fill();
  if (f.p[0] > 0.02) c.beginPath(), c.arc(0, 0, 1.1 * Math.sqrt(f.p[0]), 0, 2 * Math.PI), c.fill();
  c.restore();
  if (f.to) {
    c.globalAlpha = strength;
    c.fillStyle = '#fff';
    c.strokeStyle = '#000';
    c.lineWidth = 1.4 * px;
    c.beginPath(), c.arc(f.to[0], f.to[1], 2.6 * px, 0, 2 * Math.PI), c.fill(), c.stroke();
    c.globalAlpha = 1;
  }
}

/** The one who walks: an eye, looking where they look. `r` metres. */
export function eye(c: Ink, x: number, y: number, r: number, gaze: number, shut: boolean): void {
  c.fillStyle = '#fff';
  c.beginPath(), c.arc(x, y, r * 1.22, 0, 2 * Math.PI), c.fill();
  c.fillStyle = '#000';
  c.beginPath(), c.arc(x, y, r, 0, 2 * Math.PI), c.fill();
  c.fillStyle = '#fff';
  if (shut) {
    c.fillRect(x - r * 0.6, y - r * 0.09, r * 1.2, r * 0.18);
    return;
  }
  c.beginPath(), c.arc(x, y, r * 0.64, 0, 2 * Math.PI), c.fill();
  c.fillStyle = '#000';
  c.beginPath(), c.arc(x + Math.cos(gaze) * r * 0.27, y + Math.sin(gaze) * r * 0.27, r * 0.34, 0, 2 * Math.PI), c.fill();
}

/** Somebody who lives here: a dot, and the way they face. */
export function somebody(c: Ink, x: number, y: number, at: number, px: number, r = 0.46): void {
  c.fillStyle = '#fff';
  c.beginPath(), c.arc(x, y, r + 1.6 * px, 0, 2 * Math.PI), c.fill();
  c.fillStyle = '#000';
  c.beginPath(), c.arc(x, y, r, 0, 2 * Math.PI), c.fill();
  c.strokeStyle = '#000';
  c.lineWidth = 1.6 * px;
  c.beginPath(), c.moveTo(x, y), c.lineTo(x + Math.cos(at) * r * 1.9, y + Math.sin(at) * r * 1.9), c.stroke();
}
export function beast(c: Ink, x: number, y: number, at: number, px: number): void {
  c.strokeStyle = '#000';
  c.fillStyle = '#fff';
  c.lineWidth = 1.2 * px;
  c.beginPath(), c.arc(x, y, 0.24, 0, 2 * Math.PI), c.fill(), c.stroke();
  c.beginPath(), c.moveTo(x + Math.cos(at) * 0.24, y + Math.sin(at) * 0.24), c.lineTo(x + Math.cos(at) * 0.5, y + Math.sin(at) * 0.5), c.stroke();
}
void A;
