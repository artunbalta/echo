/**
 * Nobody walks through the stranger (C46): whoever's way leads through the place where you stand goes round you.
 *
 * It used to be one line, whoever is nearer than an arm's length is put at an arm's length, and that is a leap for
 * anybody who comes straight at you: one tenth of a second in front of you, the next behind you, and over to the other
 * side of you in between. Somebody who walks sees you in good time. So they begin to keep to one side a few steps
 * before they reach you, the side they are already on, and are back on their own way a few steps behind you. Nothing
 * here moves anybody faster than a brisk walk, whatever you do; only if you walk into them do they give way at your pace.
 *
 * This page only. The plan and the life of whoever goes round you are untouched (C27), and once they are past you they are
 * exactly where everybody else sees them.
 *
 * ONE WAY OF DOING IT for the page (`villagersLayer.ts`) and for the village without a screen (`village.ts`), where "you" is
 * whichever body is nearest: an echo learns, and keeps a body in a room, among people who go round it as they do on the page.
 * The frame is the page's, y to the north. Nothing is imported here, so the page's own thread carries nothing along with it.
 */

/** An arm's length: nearer than this nobody comes of their own accord, metres. */
export const CLEAR_M = 0.8;
/** They begin to keep to one side this far before you, and are back on their way this far behind you. */
export const SEEN_M = 2.4;
/** How fast somebody shifts beside their own pace, metres a second. */
const SHIFT_MPS = 1.5;
/** Walked into, they are never nearer than this. */
const LEAST_M = 0.6;
/** Their own way has them this much further on from one look to the next: time went on without them, in a tab nobody looked at. */
const LEAP_M = 2;

interface Going {
  x: number;
  y: number;
  /** Where their own way had them. */
  wayX: number;
  wayY: number;
  side: 1 | -1;
  /** How far they are turned from the way they would go, radians. */
  turn: number;
}

/** Somebody at a place, facing a way (local metres, radians), and how fast they go there of their own accord. */
export interface Walker {
  x: number;
  y: number;
  heading: number;
}

export class RoundYou {
  private by = new Map<string, Going>();

  /** Moves `w` to where they are drawn, if you are in their way or were a moment ago. `mps` is their own pace; 0 stands. */
  give(id: string, w: Walker, mps: number, mx: number, my: number, dt: number): void {
    const ex = w.x - mx, ey = w.y - my, d = Math.hypot(ex, ey), going = mps > 0.05;
    let p = this.by.get(id);
    if (p && Math.hypot(w.x - p.wayX, w.y - p.wayY) > LEAP_M) this.by.delete(id), (p = undefined);
    if (!p) {
      if (!(d < (going ? SEEN_M : CLEAR_M))) return;
      this.by.set(id, (p = { x: w.x, y: w.y, wayX: 0, wayY: 0, side: 1, turn: 0 }));
      p.side = -ex * Math.sin(w.heading) + ey * Math.cos(w.heading) < 0 ? -1 : 1;
    }
    p.wayX = w.x;
    p.wayY = w.y;
    let tx = w.x, ty = w.y;
    if (going) {
      const c = Math.cos(w.heading), s = Math.sin(w.heading), along = Math.abs(ex * c + ey * s);
      const need = CLEAR_M - (-ex * s + ey * c) * p.side;
      if (need > 0 && along < SEEN_M) {
        const u = 1 - along / SEEN_M, k = need * u * u * (3 - 2 * u) * p.side;
        tx -= s * k;
        ty += c * k;
      }
    } else if (d < CLEAR_M && d > 1e-6) {
      tx = mx + (ex / d) * CLEAR_M;
      ty = my + (ey / d) * CLEAR_M;
    }
    const fromX = p.x, fromY = p.y, gx = tx - p.x, gy = ty - p.y, g = Math.hypot(gx, gy), most = (mps + SHIFT_MPS) * dt;
    const k = g > most ? most / g : 1;
    p.x += gx * k;
    p.y += gy * k;
    const nx = p.x - mx, ny = p.y - my, n = Math.hypot(nx, ny);
    if (n < LEAST_M && n > 1e-6) {
      p.x = mx + (nx / n) * LEAST_M;
      p.y = my + (ny / n) * LEAST_M;
    }
    // a body faces the way it goes: turned with the sideways part of it, and back again
    const vx = p.x - fromX, vy = p.y - fromY, way = going && dt > 0 && Math.hypot(vx, vy) > 0.3 * dt ? wrap(Math.atan2(vy, vx) - w.heading) : 0;
    p.turn += (Math.max(-0.9, Math.min(0.9, way)) - p.turn) * Math.min(1, dt * 7);
    if (Math.hypot(p.x - w.x, p.y - w.y) < 0.01 && Math.abs(p.turn) < 0.02 && d >= (going ? SEEN_M : CLEAR_M)) {
      this.by.delete(id);
      return;
    }
    w.x = p.x;
    w.y = p.y;
    w.heading += p.turn;
  }
  /** They are talked to, sit, or are out of sight: what is left of a way round you is over. */
  forget(id: string): void {
    this.by.delete(id);
  }
}
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
