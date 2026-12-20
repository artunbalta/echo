/**
 * The pictures of `/walk` (C117): the whole walk from above, one instant from inside, and the length of it.
 *
 * Every mark is something in the record and nothing is smoothed. Black is the person, broken is their echo, grey is
 * nobody there; a ring is a stop and as large as it was long; a hairline goes to what was looked at; a square is an act.
 */
import { SENSE, SOURCE, T } from "@echo/brain";

import { things, type Walk } from "@/lib/brain/replay";

const INK = "#000", MID = "#595959", LINE = "#d9d9d9", FACE = '"Helvetica Neue", Helvetica, Arial, sans-serif';

export interface Mark {
  i: number;
  words: string;
}

/** A canvas as sharp as the screen, wiped; null where there is none. */
export function fresh(el: HTMLCanvasElement | null): { g: CanvasRenderingContext2D; w: number; h: number } | null {
  const g = el?.getContext("2d");
  if (!el || !g) return null;
  const d = Math.min(3, window.devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight;
  if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) (el.width = Math.round(w * d)), (el.height = Math.round(h * d));
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  g.font = `11px ${FACE}`;
  g.lineJoin = g.lineCap = "round";
  return { g, w, h };
}

/** Words where there is room for them: whoever is first keeps the place. */
function labels(g: CanvasRenderingContext2D, w: number, h: number) {
  const taken: [number, number, number, number][] = [];
  return (words: string, x: number, y: number, ink = INK): boolean => {
    const wide = g.measureText(words).width;
    for (const [dx, dy] of [[8, 4], [-8 - wide, 4], [-wide / 2, -9], [-wide / 2, 17]] as const) {
      const b: [number, number, number, number] = [x + dx - 2, y + dy - 10, x + dx + wide + 2, y + dy + 3];
      if (b[0] < 2 || b[1] < 2 || b[2] > w - 2 || b[3] > h - 2 || taken.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
      taken.push(b);
      g.fillStyle = "rgba(255,255,255,.86)";
      g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
      g.fillStyle = ink;
      g.fillText(words, x + dx, y + dy);
      return true;
    }
    return false;
  };
}

/** The path in metres, one piece for each hand that had the body, broken where the record is. */
export function pathsOf(w: Walk): [Path2D, Path2D, Path2D] {
  const out: [Path2D, Path2D, Path2D] = [new Path2D(), new Path2D(), new Path2D()], holes = new Set(w.holes);
  for (let i = 0, last = -1; i < w.n; i++) {
    const p = out[w.source[i] as 0 | 1 | 2];
    if (w.source[i] !== last || holes.has(i)) i && !holes.has(i) ? p.moveTo(w.x[i - 1]!, w.y[i - 1]!) : p.moveTo(w.x[i]!, w.y[i]!);
    p.lineTo(w.x[i]!, w.y[i]!);
    last = w.source[i]!;
  }
  return out;
}

/** From above: all of it, or the thirty metres about them. */
export function drawMap(el: HTMLCanvasElement | null, w: Walk, paths: [Path2D, Path2D, Path2D], i: number, near: boolean, acts: readonly Mark[], nameOf: (kind: number) => string): void {
  const c = fresh(el);
  if (!c || !w.n) return;
  const { g, w: W, h: H } = c, { box } = w;
  const span = near ? 30 : 0, cx = near ? w.x[i]! : (box.x0 + box.x1) / 2, cy = near ? w.y[i]! : (box.y0 + box.y1) / 2;
  const k = near ? Math.min(W, H) / span : Math.min((W - 90) / Math.max(12, box.x1 - box.x0), (H - 90) / Math.max(12, box.y1 - box.y0));
  const X = (x: number) => W / 2 + (x - cx) * k, Y = (y: number) => H / 2 + (y - cy) * k;
  const inside = (x: number, y: number) => x > -20 && y > -20 && x < W + 20 && y < H + 20;

  // what was looked at, the longest looks named
  g.lineWidth = 0.6;
  g.strokeStyle = "#a6a6a6";
  g.beginPath();
  for (const l of w.looks) {
    const m = (l.from + l.to) >> 1;
    g.moveTo(X(w.x[m]!), Y(w.y[m]!));
    g.lineTo(X(l.x), Y(l.y));
  }
  g.stroke();

  g.save();
  g.translate(W / 2 - cx * k, H / 2 - cy * k);
  g.scale(k, k);
  paths.forEach((p, hand) => {
    g.lineWidth = (hand === SOURCE.away ? 1 : 1.8) / k;
    g.strokeStyle = hand === SOURCE.away ? "#a6a6a6" : INK;
    g.setLineDash(hand === SOURCE.echo ? [5 / k, 4 / k] : []);
    g.stroke(p);
  });
  g.restore();
  g.setLineDash([]);

  const say = labels(g, W, H);
  // where they are now is never written over
  const bx = X(w.x[i]!), by = Y(w.y[i]!);
  g.lineWidth = 1.2;
  for (const s of w.stops) {
    const m = (s.from + s.to) >> 1, x = X(w.x[m]!), y = Y(w.y[m]!);
    if (!inside(x, y)) continue;
    g.beginPath();
    g.arc(x, y, 2.5 + 2.1 * Math.sqrt(s.s), 0, 7);
    g.fillStyle = "#fff";
    g.fill();
    g.strokeStyle = INK;
    g.stroke();
  }
  for (const a of acts) {
    const x = X(w.x[a.i]!), y = Y(w.y[a.i]!);
    g.fillStyle = INK;
    g.fillRect(x - 3.5, y - 3.5, 7, 7);
  }
  for (const a of acts) {
    const x = X(w.x[a.i]!), y = Y(w.y[a.i]!);
    if (inside(x, y)) say(a.words, x, y);
  }
  for (const s of [...w.stops].sort((a, b) => b.s - a.s).slice(0, 24)) {
    const m = (s.from + s.to) >> 1, x = X(w.x[m]!), y = Y(w.y[m]!);
    if (s.s >= 4 && inside(x, y)) say(`${Math.round(s.s)} s`, x, y);
  }
  const named = new Set<number>();
  for (const l of [...w.looks].sort((a, b) => b.s - a.s)) {
    const x = X(l.x), y = Y(l.y);
    if (named.has(l.slot) || named.size > 40 || !inside(x, y)) continue;
    named.add(l.slot);
    g.beginPath();
    g.arc(x, y, 2, 0, 7);
    g.fillStyle = MID;
    g.fill();
    say(nameOf(l.kind), x, y, MID);
  }

  // the body now, and the way the screen looked
  g.beginPath();
  g.moveTo(bx, by);
  g.arc(bx, by, 42, w.eye[i]! - SENSE.viewRad, w.eye[i]! + SENSE.viewRad);
  g.closePath();
  g.fillStyle = "rgba(0,0,0,.09)";
  g.fill();
  g.save();
  g.translate(bx, by);
  g.rotate(w.body[i]!);
  g.beginPath();
  g.moveTo(9, 0);
  g.lineTo(-6, 5.5);
  g.lineTo(-3.5, 0);
  g.lineTo(-6, -5.5);
  g.closePath();
  g.fillStyle = INK;
  g.strokeStyle = "#fff";
  g.lineWidth = 3;
  g.stroke();
  g.fill();
  g.restore();

  // how long a metre is
  const unit = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((m) => m * k > 56) ?? 1000;
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(16, H - 22);
  g.lineTo(16, H - 16);
  g.lineTo(16 + unit * k, H - 16);
  g.lineTo(16 + unit * k, H - 22);
  g.stroke();
  g.fillStyle = INK;
  g.fillText(`${unit} m`, 20, H - 22);
}

/** From inside: what was about them in this tenth of a second, the way they faced up, near things given more room. */
export function drawAround(el: HTMLCanvasElement | null, w: Walk, i: number, nameOf: (kind: number) => string): void {
  const c = fresh(el);
  if (!c || !w.n) return;
  const { g, w: W, h: H } = c, cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 12;
  const far = (d: number) => R * Math.sqrt(Math.min(1, d / SENSE.farM));
  const seen = things(w, i), eye = w.eye[i]! - w.body[i]! - Math.PI / 2;
  g.beginPath();
  g.moveTo(cx, cy);
  g.arc(cx, cy, R, eye - SENSE.viewRad, eye + SENSE.viewRad);
  g.closePath();
  g.fillStyle = "rgba(0,0,0,.06)";
  g.fill();
  g.strokeStyle = LINE;
  g.lineWidth = 1;
  g.fillStyle = MID;
  for (const d of [4, 16, 64]) {
    g.beginPath();
    g.arc(cx, cy, far(d), 0, 7);
    g.stroke();
    g.fillText(`${d} m`, cx + 4, cy + far(d) - 4);
  }
  // how far it could have walked in eight directions
  const r = w.row(i);
  g.strokeStyle = MID;
  g.beginPath();
  for (let q = 0; q < 8; q++) {
    const a = (q * Math.PI) / 4 - Math.PI / 2, d = far(r[T.free + q]!);
    g.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9);
    g.lineTo(cx + Math.cos(a) * Math.max(9, d), cy + Math.sin(a) * Math.max(9, d));
  }
  g.stroke();
  const say = labels(g, W, H), at = (b: number, d: number): [number, number] => [cx + Math.cos(b - Math.PI / 2) * far(d), cy + Math.sin(b - Math.PI / 2) * far(d)];
  const near = [...seen].sort((a, b) => Number(b.looked) - Number(a.looked) || Number(b.offered) - Number(a.offered) || a.distM - b.distM);
  for (const t of near) {
    const [x, y] = at(t.bearing, t.distM), on = Math.abs(t.screen) < SENSE.viewRad;
    g.beginPath();
    g.arc(x, y, 3.2, 0, 7);
    g.lineWidth = 1.1;
    g.strokeStyle = on ? INK : MID;
    g.fillStyle = on ? INK : "#fff";
    g.fill();
    g.stroke();
    if (t.looked) {
      g.beginPath();
      g.arc(x, y, 8, 0, 7);
      g.stroke();
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(x, y);
      g.stroke();
    }
    if (t.offered) g.strokeRect(x - 6.5, y - 6.5, 13, 13);
  }
  for (const t of near.slice(0, 12)) say(nameOf(t.kind), ...at(t.bearing, t.distM), Math.abs(t.screen) < SENSE.viewRad ? INK : MID);
  // the body, facing up
  g.beginPath();
  g.moveTo(cx, cy - 9);
  g.lineTo(cx + 5.5, cy + 6);
  g.lineTo(cx, cy + 3.5);
  g.lineTo(cx - 5.5, cy + 6);
  g.closePath();
  g.fillStyle = INK;
  g.fill();
}

/** The length of it: how fast, what was looked at, when there was talk, whose hand; and where in it we are. */
export function drawLength(el: HTMLCanvasElement | null, w: Walk, i: number, acts: readonly Mark[]): void {
  const c = fresh(el);
  if (!c || !w.n) return;
  const { g, w: W, h: H } = c, t0 = w.t[0]!, t1 = Math.max(t0 + 1, w.t[w.n - 1]!), X = (t: number) => ((t - t0) / (t1 - t0)) * W;
  const ground = H - 18, top = 14;
  // the echo's part, on a grey ground
  g.fillStyle = "#e6e6e6";
  for (let a = 0; a < w.n; a++) {
    if (w.source[a] !== SOURCE.echo) continue;
    let b = a;
    while (b + 1 < w.n && w.source[b + 1] === SOURCE.echo) b++;
    g.fillRect(X(w.t[a]!), top - 4, Math.max(1, X(w.t[b]!) - X(w.t[a]!)), ground - top + 4);
    a = b;
  }
  // how fast, the most of it in each column: nothing is averaged away
  const most = new Float32Array(Math.ceil(W) + 1).fill(-1);
  for (let a = 0; a < w.n; a++) {
    const x = Math.floor(X(w.t[a]!));
    if (w.speed[a]! > most[x]!) most[x] = w.speed[a]!;
  }
  g.fillStyle = INK;
  for (let x = 0; x < W; x++) if (most[x]! >= 0) g.fillRect(x, ground - Math.max(1, (Math.min(6, most[x]!) / 6) * (ground - top)), 1, Math.max(1, (Math.min(6, most[x]!) / 6) * (ground - top)));
  // what they looked at: a bar for each look, high and low by turns so that two can be told apart
  w.looks.forEach((l, q) => g.fillRect(X(w.t[l.from]!), ground + (q % 2 ? 7 : 4), Math.max(1, X(w.t[l.to]!) - X(w.t[l.from]!)), 2));
  for (let a = 0; a < w.n; a++) if (w.talking[a]) g.fillRect(X(w.t[a]!), ground + 11, Math.max(1, W / w.n), 4);
  for (const a of acts) g.fillRect(X(w.t[a.i]!) - 2.5, top - 12, 5, 5);
  g.fillRect(X(w.t[i]!) - 0.5, 0, 1.5, H);
}
