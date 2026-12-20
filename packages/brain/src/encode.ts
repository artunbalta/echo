/**
 * From ticks to what the shared network is shown (section 6 of the owner's document).
 *
 * The past is put in front of the network at fixed distances (0.1 to 3.2 seconds back) instead of being carried
 * along inside it: no recurrent layer, so the browser, the room and the trainer get the same answer from the same
 * ticks, and any moment can be run again alone.
 *
 * What lies between now and then is told as a difference in the body's own frame: how far it came, how far it
 * turned, how far the eye went. The frame those differences are taken in (`px, py, at`) begins at nothing when a
 * session begins and is never written down.
 */
import { O, HEAD, SIZE, T, THINGS } from "./tick.js";

/** Ticks back. */
export const LAGS = [1, 2, 4, 8, 16, 32] as const;
export const NOW = 32;
export const PER_LAG = 12;
export const BODY = NOW + LAGS.length * PER_LAG;
export const PLACE = 20;
/** Numbers a thing is told with, beside its kind and group. */
export const NUM = 16;

export interface Enc {
  body: Float32Array;
  place: Float32Array;
  /** THINGS rows of NUM */
  things: Float32Array;
  kinds: Uint8Array;
  n: number;
}
export const newEnc = (): Enc => ({ body: new Float32Array(BODY), place: new Float32Array(PLACE), things: new Float32Array(THINGS * NUM), kinds: new Uint8Array(THINGS), n: 0 });

const RING = 64;
/** Per remembered tick: px, py, heading, camera, pitch, speed, run, yawRel, inF, inR, jump, t */
const W = 12;
const clip = (v: number, m: number): number => (v > m ? m : v < -m ? -m : v);

export class History {
  private ring = new Float64Array(RING * W);
  /** Ticks since the session, or the last gap, began. */
  count = 0;
  private px = 0;
  private py = 0;
  private at = 0;
  private cam = 0;

  reset(): void {
    this.count = 0;
    this.px = this.py = this.at = this.cam = 0;
  }

  /** Remember a tick. A gap (a hidden tab, another session) starts the past again. Returns false when it did. */
  push(r: Float32Array): boolean {
    let whole = true;
    if (this.count) {
      const gap = r[T.t] - this.ring[((this.count - 1) % RING) * W + 11];
      if (gap > 0.55 || gap < 0) this.reset(), (whole = false);
    }
    const c = Math.cos(this.at), s = Math.sin(this.at);
    this.px += r[T.stepF] * c - r[T.stepR] * s;
    this.py += r[T.stepF] * s + r[T.stepR] * c;
    this.at += r[T.turn];
    this.cam += r[T.dYaw];
    const q = (this.count++ % RING) * W, b = this.ring;
    b[q] = this.px;
    b[q + 1] = this.py;
    b[q + 2] = this.at;
    b[q + 3] = this.cam;
    b[q + 4] = r[T.pitch];
    b[q + 5] = r[T.speed];
    b[q + 6] = r[T.run];
    b[q + 7] = r[T.yawRel];
    b[q + 8] = r[T.inF];
    b[q + 9] = r[T.inR];
    b[q + 10] = r[T.jump];
    b[q + 11] = r[T.t];
    return whole;
  }

  /** Where the body stands in the frame of this session: for measuring what it did since an earlier tick. */
  pose(out: { x: number; y: number; at: number; cam: number; pitch: number }): void {
    const q = ((this.count - 1) % RING) * W;
    out.x = this.px;
    out.y = this.py;
    out.at = this.at;
    out.cam = this.cam;
    out.pitch = this.ring[q + 4];
  }

  /** What the network sees at the tick just remembered. */
  encode(r: Float32Array, e: Enc): void {
    const b = e.body;
    b[0] = r[T.speed] / 2;
    b[1] = r[T.run];
    b[2] = r[T.jump];
    for (let i = 0; i < 6; i++) b[3 + i] = r[T.state] === i ? 1 : 0;
    b[9] = clip(r[T.turn] * 3, 3);
    b[10] = clip(r[T.stepF] * 6, 4);
    b[11] = clip(r[T.stepR] * 6, 4);
    b[12] = Math.sin(r[T.yawRel]);
    b[13] = Math.cos(r[T.yawRel]);
    b[14] = r[T.pitch];
    b[15] = r[T.zoom] / 10;
    b[16] = clip(r[T.dYaw] * 5, 3);
    b[17] = clip(r[T.dPitch] * 5, 3);
    b[18] = r[T.inF];
    b[19] = r[T.inR];
    b[20] = Math.log1p(r[T.stillS]) / 3;
    b[21] = Math.log1p(r[T.goingS]) / 3;
    b[22] = Math.log1p(r[T.idleS]) / 3;
    b[23] = r[T.act] ? 1 : 0;
    b[24] = r[T.actK];
    b[25] = r[T.holding];
    b[26] = r[T.seated];
    b[27] = r[T.aboard];
    b[28] = r[T.indoors];
    b[29] = r[T.talking];
    b[30] = r[T.awaited];
    b[31] = Math.log1p(r[T.watchers]) / 2;
    const now = ((this.count - 1) % RING) * W, g = this.ring;
    const c = Math.cos(this.at), s = Math.sin(this.at);
    for (let l = 0; l < LAGS.length; l++) {
      const back = Math.min(LAGS[l], this.count - 1), q = ((this.count - 1 - back) % RING) * W, o = NOW + l * PER_LAG;
      const dx = this.px - g[q], dy = this.py - g[q + 1], span = 0.3 + LAGS[l] * 0.2;
      b[o] = g[q + 5] / 2;
      b[o + 1] = g[q + 6];
      b[o + 2] = (dx * c + dy * s) / span;
      b[o + 3] = (-dx * s + dy * c) / span;
      b[o + 4] = clip((this.at - g[q + 2]) / 1.5, 2.5);
      b[o + 5] = clip((this.cam - g[q + 3]) / 1.5, 2.5);
      b[o + 6] = clip((g[now + 4] - g[q + 4]) * 3, 2.5);
      b[o + 7] = Math.sin(g[q + 7]);
      b[o + 8] = Math.cos(g[q + 7]);
      b[o + 9] = g[q + 8];
      b[o + 10] = g[q + 9];
      b[o + 11] = g[q + 5] < 0.15 ? 1 : 0;
    }

    const p = e.place;
    p[0] = r[T.hourSin];
    p[1] = r[T.hourCos];
    for (let i = 0; i < 6; i++) p[2 + i] = r[T.weather] === i ? 1 : 0;
    p[8] = r[T.novelty];
    p[9] = Math.exp(-r[T.edgeM] / 20);
    p[10] = Math.exp(-r[T.waterM] / 5);
    p[11] = Math.exp(-r[T.waterM] / 25);
    for (let i = 0; i < 8; i++) p[12 + i] = r[T.free + i] / 10;

    const n = Math.min(THINGS, r[T.n]);
    e.n = n;
    for (let i = 0; i < THINGS; i++) {
      const q = HEAD + i * SIZE, o = i * NUM, t = e.things;
      if (i >= n) {
        e.kinds[i] = 0;
        t.fill(0, o, o + NUM);
        continue;
      }
      e.kinds[i] = r[q + O.kind];
      const d = r[q + O.distM], v = r[q + O.verbs];
      let bits = 0;
      for (let m = v; m; m &= m - 1) bits++;
      t[o] = Math.sin(r[q + O.bearing]);
      t[o + 1] = Math.cos(r[q + O.bearing]);
      t[o + 2] = clip(r[q + O.screen] / 1.5, 2.1);
      t[o + 3] = Math.cos(r[q + O.screen]);
      t[o + 4] = Math.exp(-d / 2);
      t[o + 5] = Math.exp(-d / 8);
      t[o + 6] = Math.exp(-d / 30);
      t[o + 7] = clip(r[q + O.closing] / 2, 2);
      t[o + 8] = r[q + O.faces];
      t[o + 9] = r[q + O.slot] === r[T.look] ? 1 : 0;
      t[o + 10] = Math.log1p(r[q + O.seenS]) / 3;
      t[o + 11] = Math.log1p(r[q + O.lookedS]) / 3;
      t[o + 12] = r[q + O.met];
      t[o + 13] = v ? 1 : 0;
      t[o + 14] = bits / 4;
      t[o + 15] = r[q + O.speed] / 2;
    }
  }
}
