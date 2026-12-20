/**
 * A walk, drawn again from its record (C117): the sums behind the page where one looks at what was seen (`/walk`).
 *
 * THERE IS NO PLACE IN THE RECORD. A tick says how far the body went since the last one and how much it turned, in the
 * body's own frame, and where a thing is from there; never where on the planet any of it was. So the walk is added up
 * again here, tick upon tick, from a start that is called the middle, with the way they first faced called up. What
 * comes out is drawn from exactly what the network is given and nothing more. That is what makes it worth looking at:
 * if this is the walk that was walked, the record sees.
 *
 * WHAT IS READ OUT OF IT is only what is written in it. A stop is a stretch in which the body did not go; a look is a
 * stretch in which one thing stayed nearest the middle of the screen; a hole is where the next tick is not a tenth of a
 * second after the last. No meaning is given to any of them.
 */
import { HEAD, O, PACKED, SIZE, SOURCE, T, TICK, unpack } from "@echo/brain";

import type { SenseEvent } from "../../game/world/senseLayer";

/** Slower than this is standing, metres a second. */
const STILL_MPS = 0.15;
/** Shorter than this is a step and not a stop; and a glance and not a look, seconds. */
const STOP_S = 1.5;
const LOOK_S = 0.7;
/** Two ticks further apart than this have something missing between them, seconds. */
const HOLE_S = 0.25;

export interface Span {
  /** The first tick of it and the last. */
  from: number;
  to: number;
  s: number;
}
export interface Look extends Span {
  slot: number;
  kind: number;
  /** Where that thing stood, in the middle of the look. */
  x: number;
  y: number;
}
export interface Walk {
  n: number;
  /** Seconds since the session began; metres from the start, x to the right of the first way faced and y back from it. */
  t: Float64Array;
  x: Float64Array;
  y: Float64Array;
  /** The way the body faced and the way the screen looked, radians: 0 is right, and up is a quarter turn less. */
  body: Float64Array;
  eye: Float64Array;
  speed: Float32Array;
  source: Uint8Array;
  talking: Uint8Array;
  act: Uint16Array;
  looks: Look[];
  stops: Span[];
  /** The ticks that do not follow on the one before them. */
  holes: number[];
  walkedM: number;
  stoodS: number;
  /** How many ticks there are by whose hand was on the body: person, echo, nobody. */
  by: [number, number, number];
  /** The smallest box it all fits in. */
  box: { x0: number; y0: number; x1: number; y1: number };
  /** The whole of a tick, every thing in it too. The same array each time. */
  row(i: number): Float32Array;
}

/** A thing of a tick, where it stood. */
export interface Seen {
  kind: number;
  slot: number;
  x: number;
  y: number;
  distM: number;
  /** From the way the body faced, and from the middle of the screen. */
  bearing: number;
  screen: number;
  looked: boolean;
  /** It stood in the prompt, with something to do at it. */
  offered: boolean;
}

/** The minutes of one session, the oldest first. */
export function walkOf(minutes: readonly { n: number; data: ArrayBuffer }[]): Walk {
  const n = minutes.reduce((s, m) => s + m.n, 0), starts: number[] = [];
  for (let i = 0, k = 0; i < minutes.length; k += minutes[i++]!.n) starts.push(k);
  const views = minutes.map((m) => new DataView(m.data)), r = new Float32Array(TICK);
  const row = (i: number): Float32Array => {
    let m = starts.length - 1;
    while (m > 0 && starts[m]! > i) m--;
    unpack(views[m]!, (i - starts[m]!) * PACKED, r);
    return r;
  };
  const w: Walk = {
    n, t: new Float64Array(n), x: new Float64Array(n), y: new Float64Array(n), body: new Float64Array(n), eye: new Float64Array(n),
    speed: new Float32Array(n), source: new Uint8Array(n), talking: new Uint8Array(n), act: new Uint16Array(n),
    looks: [], stops: [], holes: [], walkedM: 0, stoodS: 0, by: [0, 0, 0], box: { x0: 0, y0: 0, x1: 0, y1: 0 }, row,
  };
  let x = 0, y = 0, h = -Math.PI / 2;
  let stop = -1, look = -1, slot = 0, kind = 0;
  const { box } = w;
  const stopped = (to: number) => {
    if (stop >= 0 && w.t[to]! - w.t[stop]! >= STOP_S) w.stops.push({ from: stop, to, s: w.t[to]! - w.t[stop]! });
    stop = -1;
  };
  const looked = (to: number) => {
    const s = look >= 0 ? w.t[to]! - w.t[look]! : 0;
    if (slot && s >= LOOK_S) {
      // where it stood is read in the middle of the look, or wherever nearest to that the tick still has it
      for (let mid = (look + to) >> 1, off = 0; off <= to - look; off++) {
        const i = mid + (off % 2 ? 1 : -1) * ((off + 1) >> 1);
        if (i < look || i > to) continue;
        const at = things(w, i).find((q) => q.slot === slot);
        if (at) {
          w.looks.push({ from: look, to, s, slot, kind: at.kind || kind, x: at.x, y: at.y });
          break;
        }
      }
    }
    look = -1;
  };
  for (let i = 0; i < n; i++) {
    row(i);
    const hole = i > 0 && r[T.t]! - w.t[i - 1]! > HOLE_S, src = r[T.source]!, now = r[T.look]!;
    w.t[i] = r[T.t]!;
    if (i) {
      // in the frame the body had then, and then it turned
      const f = r[T.stepF]!, s = r[T.stepR]!, c = Math.cos(h), q = Math.sin(h);
      x += c * f - q * s;
      y += q * f + c * s;
      h += r[T.turn]!;
      w.walkedM += Math.hypot(f, s);
    }
    w.x[i] = x;
    w.y[i] = y;
    w.body[i] = h;
    w.eye[i] = h + r[T.yawRel]!;
    w.speed[i] = r[T.speed]!;
    w.source[i] = src;
    w.talking[i] = r[T.talking]!;
    w.act[i] = r[T.act]!;
    w.by[src as 0 | 1 | 2]++;
    if (x < box.x0) box.x0 = x;
    if (x > box.x1) box.x1 = x;
    if (y < box.y0) box.y0 = y;
    if (y > box.y1) box.y1 = y;
    if (hole) w.holes.push(i);
    if (src !== SOURCE.away && r[T.speed]! < STILL_MPS) {
      if (stop < 0 || hole) stopped(i - 1), (stop = i);
      if (i && !hole) w.stoodS += w.t[i]! - w.t[i - 1]!;
    } else if (stop >= 0) stopped(i - 1);
    if (now !== slot || hole) looked(i - 1), (slot = now), (look = now ? i : -1), row(i);
    if (now && i === look) for (let k = 0; k < r[T.n]!; k++) if (r[HEAD + k * SIZE + O.slot] === now) kind = r[HEAD + k * SIZE + O.kind]!;
  }
  if (n) stopped(n - 1), looked(n - 1);
  return w;
}

/** Everything the body had about it in this tick, where it stood. */
export function things(w: Walk, i: number): Seen[] {
  const r = w.row(i), x = w.x[i]!, y = w.y[i]!, h = w.body[i]!;
  return Array.from({ length: r[T.n]! }, (_, k) => {
    const o = HEAD + k * SIZE, d = r[o + O.distM]!, b = r[o + O.bearing]!;
    return { kind: r[o + O.kind]!, slot: r[o + O.slot]!, x: x + Math.cos(h + b) * d, y: y + Math.sin(h + b) * d, distM: d, bearing: b, screen: r[o + O.screen]!, looked: r[o + O.slot] === r[T.look], offered: r[o + O.verbs]! > 0 };
  });
}

/** The tick at this time, or the last before it. */
export function tickAt(w: Walk, t: number): number {
  let a = 0, b = w.n - 1;
  while (a < b) {
    const m = (a + b + 1) >> 1;
    if (w.t[m]! <= t + 1e-6) a = m;
    else b = m - 1;
  }
  return a;
}

/** What is worth a line in the list: a line of somebody else's is only the beginning of a wait. */
export const worthALine = (e: SenseEvent): boolean => e.what !== "line";
