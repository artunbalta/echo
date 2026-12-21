/**
 * Room around a body (DECISIONS C132): nobody walks through anybody else, nor through the stranger.
 *
 * Presentation only, as `roundYou` is (C46): where somebody's day has them is untouched; where they are drawn is
 * moved by a small offset of their own. Somebody walking sees a body in their way in good time and keeps to one
 * side of it, the side they are already on (to their right when they meet head on); two who walk the same way
 * fall in side by side. Two who stand where the day has both of them each give way by half. Whoever sits, works
 * or is held in talk is `fixed`: others make room, they make none. When there is room again the offset fades at
 * an unhurried pace, never back into anybody.
 *
 * The stranger is a body too, but nobody here steps aside for them in advance: villagers already do in
 * `roundYou`, and the people of a moment walk up to the stranger, or past them on a narrow way, as the moment
 * has them (C87); that is what is watched. Here they are only kept from walking into the stranger: a touch, a
 * bump of shoulders, and never inside.
 *
 * The layers that draw people (`villagersLayer`, `momentsLayer`) share one space per village (`spaceFor`).
 * Each asks `keep` where a person may be drawn this frame, against where everyone else was last drawn, and
 * says with `put` where they were drawn. Local metres of the village, y to the north, as `roundYou`'s.
 */

/** Half the width across the shoulders of a grown body, with a little room: scaled by the body's size. */
export const BODY_M = 0.24;
/** What two shoulders keep between them. */
export const GAP_M = 0.14;
/** Between two people of one moment, who were set where they stand by hand. */
export const GROUP_GAP_M = 0.04;
/** The stranger, as a body. */
export const STRANGER_M = 0.3;
/** How far ahead a walker sees somebody in their way. */
const SEEN_M = 1.8;
/** How fast somebody steps aside beside their own pace, and drifts back when there is room. */
const SHIFT_MPS = 1.1;
const BACK_MPS = 0.35;
/** Nobody is drawn further than this from where their day has them. */
const MOST_M = 1.4;
/**
 * The fastest anybody is moved out of somebody else, metres a second: a quick shuffle aside, never a leap. Two who
 * find themselves inside each other at once (one comes into sight there, or the day sets both on one spot) part
 * within a few frames. Out of the stranger's way they go at once, at the stranger's own pace, as in `roundYou`.
 */
export const OUT_MPS = 2.5;
/** A body not put for this long has gone. */
const STALE_S = 0.4;

interface Body {
  x: number;
  y: number;
  r: number;
  hx: number;
  hy: number;
  moving: boolean;
  fixed: boolean;
  stranger: boolean;
  group: string | undefined;
  at: number;
}

/** The id the stranger is put under. */
export const STRANGER = "stranger";

const order = (a: string, b: string) => (a < b ? 1 : -1);

export class PersonalSpace {
  private bodies = new Map<string, Body>();
  private offsets = new Map<string, { x: number; y: number; at: number }>();

  /**
   * Where `id` may be drawn this frame (into `out`), for somebody whose day has them at `x, y`, facing `heading`
   * (radians, 0 east), body radius `r`. `moving`: they walk or run. `now`: seconds, `dt` since the last frame.
   */
  keep(id: string, x: number, y: number, r: number, heading: number, moving: boolean, fixed: boolean, dt: number, now: number, out: { x: number; y: number }, group?: string): void {
    let o = this.offsets.get(id);
    if (!o || now - o.at > 1) this.offsets.set(id, (o = { x: 0, y: 0, at: now }));
    o.at = now;
    if (fixed) {
      o.x = o.y = 0;
      out.x = x;
      out.y = y;
      return;
    }
    dt = Math.min(Math.max(dt, 0), 0.1);
    const hx = Math.cos(heading), hy = Math.sin(heading);
    // Left of the way they face.
    const lx = -hy, ly = hx;
    const px = x + o.x, py = y + o.y;
    // Seen in good time: the most this walker has to step aside for anybody in their way.
    let want = 0;
    let pushX = 0, pushY = 0, awayX = 0, awayY = 0;
    for (const [other, b] of this.bodies) {
      if (other === id) continue;
      if (now - b.at > STALE_S) {
        this.bodies.delete(other);
        continue;
      }
      const room = r + b.r + (b.stranger || (group !== undefined && group === b.group) ? GROUP_GAP_M : GAP_M);
      let ex = px - b.x, ey = py - b.y;
      if (moving && !b.stranger) {
        const ahead = -(ex * hx + ey * hy);
        const side = ex * lx + ey * ly;
        if (ahead > -room && ahead < SEEN_M && Math.abs(side) < room) {
          // The side they are on; met head on, or exactly abreast, their right (or by name, so two pick two sides).
          const facing = b.moving ? hx * b.hx + hy * b.hy : 0;
          const s = Math.abs(side) > 0.02 ? Math.sign(side) : facing < -0.5 ? -1 : order(id, other);
          const need = s * room - side;
          if (Math.abs(need) > Math.abs(want)) want = need;
        }
      }
      // Already inside each other: out, half each, all of it for whoever is fixed; no faster than `OUT_MPS`.
      const d = Math.hypot(ex, ey);
      if (d < room) {
        if (d < 1e-4) {
          const a = (order(id, other) > 0 ? 0.25 : 0.75) * Math.PI * 2 + heading;
          ex = Math.cos(a);
          ey = Math.sin(a);
        } else {
          ex /= d;
          ey /= d;
        }
        const share = b.fixed ? 1 : 0.5;
        if (b.stranger) {
          awayX += ex * (room - d);
          awayY += ey * (room - d);
        } else {
          pushX += ex * (room - d) * share;
          pushY += ey * (room - d) * share;
        }
      }
    }
    if (want !== 0) {
      const step = Math.sign(want) * Math.min(Math.abs(want), SHIFT_MPS * dt);
      o.x += lx * step;
      o.y += ly * step;
    } else if (pushX === 0 && pushY === 0 && awayX === 0 && awayY === 0) {
      // Room again: back towards their own way, unhurried, but not into anybody.
      const len = Math.hypot(o.x, o.y);
      if (len > 0) {
        const k = Math.max(0, len - BACK_MPS * dt) / len;
        const nx = o.x * k, ny = o.y * k;
        if (this.free(id, x + nx, y + ny, r, now, group)) {
          o.x = nx;
          o.y = ny;
        }
      }
    }
    const pushed = Math.hypot(pushX, pushY), most = OUT_MPS * dt;
    if (pushed > most) {
      pushX *= most / pushed;
      pushY *= most / pushed;
    }
    o.x += pushX + awayX;
    o.y += pushY + awayY;
    const len = Math.hypot(o.x, o.y);
    if (len > MOST_M) {
      o.x *= MOST_M / len;
      o.y *= MOST_M / len;
    }
    out.x = x + o.x;
    out.y = y + o.y;
  }

  /** Where `id` was drawn this frame, for the others to keep out of. */
  put(id: string, x: number, y: number, r: number, heading: number, moving: boolean, fixed: boolean, now: number, group?: string): void {
    const b = this.bodies.get(id);
    const stranger = id === STRANGER;
    if (b) {
      b.x = x;
      b.y = y;
      b.r = r;
      b.hx = Math.cos(heading);
      b.hy = Math.sin(heading);
      b.moving = moving;
      b.fixed = fixed || stranger;
      b.stranger = stranger;
      b.group = group;
      b.at = now;
    } else this.bodies.set(id, { x, y, r, hx: Math.cos(heading), hy: Math.sin(heading), moving, fixed: fixed || stranger, stranger, group, at: now });
  }

  /** Where the stranger stands this frame. */
  stranger(x: number, y: number, now: number): void {
    this.put(STRANGER, x, y, STRANGER_M, 0, false, true, now);
  }

  /** Gone from sight: no room is kept for them. */
  forget(id: string): void {
    this.bodies.delete(id);
    this.offsets.delete(id);
  }

  /** How far `id` is drawn from where their day has them. */
  offset(id: string): number {
    const o = this.offsets.get(id);
    return o ? Math.hypot(o.x, o.y) : 0;
  }

  private free(id: string, x: number, y: number, r: number, now: number, group?: string): boolean {
    for (const [other, b] of this.bodies) {
      if (other === id || now - b.at > STALE_S) continue;
      const room = r + b.r + (b.stranger || (group !== undefined && group === b.group) ? GROUP_GAP_M : GAP_M);
      if (Math.hypot(x - b.x, y - b.y) < room) return false;
    }
    return true;
  }
}

const spaces = new WeakMap<object, PersonalSpace>();
/** The one space of a village, shared by whatever draws its people: keyed by the village's frame. */
export function spaceFor(frame: object): PersonalSpace {
  let s = spaces.get(frame);
  if (!s) spaces.set(frame, (s = new PersonalSpace()));
  return s;
}
