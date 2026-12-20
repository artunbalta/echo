/**
 * One of the two walks, from above (`Which.tsx`): hairlines for what stands there, dots for who is about, black for the
 * one who walks. Both are drawn in one window and at one size, or the size would be what tells them apart.
 */
import { SENSE } from "@echo/brain";

import { DOES, POSES_HZ, type Walk } from "@/lib/which/link";
import type { About } from "@/lib/which/walk";
import { fresh } from "../replay/draw";
import type { Chart } from "../street/chart";

const INK = "#000", MID = "#595959", SOFT = "#a6a6a6";
/** Room about the two walks, and the least that is shown: metres. */
const ROOM_M = 6;
const LEAST_M = 13;
/** Standing is going less than this between two poses, metres, and it is a stop after so many of them. */
const STANDS_M = 0.03;
const STOP = 5;

/** The window both are seen through: its middle, and how far from it there is something to see. Metres from the well. */
export interface Window {
  x: number;
  y: number;
  halfX: number;
  halfY: number;
}
export function windowOf(walks: readonly Walk[]): Window {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const w of walks)
    for (let i = 0; i < w.x.length; i++) (x0 = Math.min(x0, w.x[i]!)), (x1 = Math.max(x1, w.x[i]!)), (y0 = Math.min(y0, w.y[i]!)), (y1 = Math.max(y1, w.y[i]!));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, halfX: Math.max(LEAST_M, (x1 - x0) / 2 + ROOM_M), halfY: Math.max(LEAST_M, (y1 - y0) / 2 + ROOM_M) };
}

/** Where they stood: from which pose to which, in order. */
export function stopsOf(w: Walk): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  let from = 0;
  for (let i = 1; i <= w.x.length; i++) {
    if (i < w.x.length && Math.hypot(w.x[i]! - w.x[i - 1]!, w.y[i]! - w.y[i - 1]!) < STANDS_M) continue;
    if (i - 1 - from >= STOP) out.push({ from, to: i - 1 });
    from = i;
  }
  return out;
}

const turned = (a: number, b: number, u: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;

/** The walk as far as `s` seconds in. `chart` and `people` come a moment after the walks do. */
export function drawWalk(el: HTMLCanvasElement | null, w: Walk, win: Window, s: number, chart: Chart | null, people: About | null): void {
  const c = fresh(el);
  if (!c) return;
  const { g, w: W, h: H } = c, k = Math.min(W / (2 * win.halfX), H / (2 * win.halfY));
  const X = (x: number) => W / 2 + (x - win.x) * k, Y = (y: number) => H / 2 + (y - win.y) * k;
  const f = Math.max(0, Math.min(w.x.length - 1, s * POSES_HZ)), i = Math.floor(f), j = Math.min(w.x.length - 1, i + 1), u = f - i;

  if (chart) ground(g, chart, (x) => X(x - chart.centre[0]), (y) => Y(y - chart.centre[1]), k);

  // who else is about
  const now = people?.[i], next = people?.[j];
  if (now) {
    g.fillStyle = g.strokeStyle = MID;
    g.lineWidth = 1;
    const same = next?.length === now.length;
    for (let q = 0; q < now.length; q += 3) {
      const px = X(now[q]! + (same ? (next![q]! - now[q]!) * u : 0)), py = Y(now[q + 1]! + (same ? (next![q + 1]! - now[q + 1]!) * u : 0)), a = now[q + 2]!;
      g.beginPath();
      g.arc(px, py, 2.6, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + Math.cos(a) * 6, py + Math.sin(a) * 6);
      g.stroke();
    }
  }

  // all of it faintly, and what has been walked so far
  const bx = X(w.x[i]! + (w.x[j]! - w.x[i]!) * u), by = Y(w.y[i]! + (w.y[j]! - w.y[i]!) * u);
  const line = (to: number) => {
    g.beginPath();
    g.moveTo(X(w.x[0]!), Y(w.y[0]!));
    for (let q = 1; q <= to; q++) g.lineTo(X(w.x[q]!), Y(w.y[q]!));
  };
  g.strokeStyle = SOFT;
  g.lineWidth = 1;
  line(w.x.length - 1);
  g.stroke();
  g.strokeStyle = INK;
  g.lineWidth = 2;
  line(i);
  g.lineTo(bx, by);
  g.stroke();
  for (const p of stopsOf(w)) {
    if (p.from > f) break;
    const stood = (Math.min(f, p.to) - p.from) / POSES_HZ;
    g.beginPath();
    g.arc(X(w.x[p.from]!), Y(w.y[p.from]!), 2.5 + 2.3 * Math.sqrt(stood), 0, 7);
    g.fillStyle = "#fff";
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 1.2;
    g.stroke();
  }

  // the one who walks: where they look, and the way their body faces
  const eye = turned(w.eye[i]!, w.eye[j]!, u), body = turned(w.heading[i]!, w.heading[j]!, u), does = w.does[i]!;
  g.beginPath();
  g.moveTo(bx, by);
  g.arc(bx, by, 40, eye - SENSE.viewRad, eye + SENSE.viewRad);
  g.closePath();
  g.fillStyle = "rgba(0,0,0,.1)";
  g.fill();
  g.save();
  g.translate(bx, by);
  g.rotate(body);
  g.beginPath();
  g.moveTo(10, 0);
  g.lineTo(-6.5, 6);
  g.lineTo(-4, 0);
  g.lineTo(-6.5, -6);
  g.closePath();
  g.lineWidth = 1.6;
  g.strokeStyle = INK;
  g.fillStyle = does === DOES.sits ? "#fff" : INK;
  g.fill();
  g.stroke();
  g.restore();
  if (does === DOES.acts) g.strokeRect(bx - 11, by - 11, 22, 22);
}

/** What stands there, in hairlines: the shore, the worn ground, trees, houses with their doors, benches and the well. */
function ground(g: CanvasRenderingContext2D, m: Chart, X: (x: number) => number, Y: (y: number) => number, k: number): void {
  g.strokeStyle = SOFT;
  g.lineWidth = 1;
  const line = (l: Float32Array) => {
    for (let i = 0; i + 1 < l.length; i += 2) i ? g.lineTo(X(l[i]!), Y(l[i + 1]!)) : g.moveTo(X(l[0]!), Y(l[1]!));
  };
  g.beginPath();
  for (const l of m.sea) line(l), g.closePath();
  for (const l of m.waves) line(l);
  g.stroke();
  g.setLineDash([1, 4]);
  g.beginPath();
  for (const [x1, y1, x2, y2] of m.paths as [number, number, number, number][]) g.moveTo(X(x1), Y(y1)), g.lineTo(X(x2), Y(y2));
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  for (let i = 0; i < m.trees.length; i += 3) {
    const x = X(m.trees[i]!), y = Y(m.trees[i + 1]!), r = m.trees[i + 2]! * k;
    g.moveTo(x + r, y), g.arc(x, y, r, 0, 7);
  }
  g.stroke();
  g.strokeStyle = INK;
  for (const [x, y, cos, sin, along, across] of m.houses as [number, number, number, number, number, number][]) {
    g.save();
    g.transform(cos, sin, -sin, cos, X(x), Y(y));
    g.fillStyle = "#fff";
    g.fillRect(-along * k, -across * k, 2 * along * k, 2 * across * k);
    g.strokeRect(-along * k, -across * k, 2 * along * k, 2 * across * k);
    g.beginPath(), g.moveTo(0, -across * k), g.lineTo(0, across * k), g.stroke();
    // the door
    g.fillStyle = INK;
    g.fillRect(along * k - 1.5, -0.55 * k, 3, 1.1 * k);
    g.restore();
  }
  g.beginPath();
  for (const [x, y, at] of m.benches as [number, number, number][]) g.moveTo(X(x - Math.cos(at) * 1.1), Y(y - Math.sin(at) * 1.1)), g.lineTo(X(x + Math.cos(at) * 1.1), Y(y + Math.sin(at) * 1.1));
  g.lineWidth = 2;
  g.stroke();
  g.lineWidth = 1;
  g.beginPath();
  g.arc(X(m.well[0]), Y(m.well[1]), 1.1 * k, 0, 7);
  g.stroke();
}
