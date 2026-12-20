/**
 * One tick: everything the network may know about one tenth of a second (C117).
 *
 * TEN A SECOND, WITHOUT A GAP. Standing still is a tick like any other: nothing is skipped because it looks
 * like the one before it. That is the whole difference from every record this repository kept until now.
 *
 * EVERYTHING IS RELATIVE TO THE BODY. How far, which way, how fast; never where. No coordinate, no name and no
 * identity is in here: a person in a room is a distance, an angle and a number that means nothing outside the
 * session (`slot`), and the network is not even shown that.
 *
 * ONE FLAT ROW, so that the world's loop writes it without allocating and the worker reads it without parsing.
 * `T` names the places of the head, `O` those of a thing. Angles are radians and turn the way the ground frame
 * does: x east, y south, so a positive angle is to the RIGHT.
 *
 * AND ONE PACKED FORM, 400 bytes: what is kept on the device (14 MB an hour). The network is fed from the packed
 * form, live as well as when a record is read again, so a point rebuilt from its record is the same point.
 */

export const HZ = 10;
export const DT = 1 / HZ;
/** How many things a tick holds: the nearest, those on the screen first. */
export const THINGS = 24;

/** The head of a row. */
export const T = {
  /** Seconds since the session began. */ t: 0,
  /** Metres a second. */ speed: 1,
  /** How much the body turned since the last tick. */ turn: 2,
  run: 3,
  jump: 4,
  /** How long it has stood, and how long it has been going, seconds. */ stillS: 5,
  goingS: 6,
  /** STATES */ state: 7,
  /** The act under way (kinds.ts `actNo`, 0 for none) and how much of it is done. */ act: 8,
  actK: 9,
  holding: 10,
  seated: 11,
  aboard: 12,
  indoors: 13,
  talking: 14,
  /** Where the body went since the last tick, metres, in the frame it had then: ahead, and to its right. */ stepF: 15,
  stepR: 16,
  /** The way the camera looks, from the way the body faces. */ yawRel: 17,
  pitch: 18,
  zoom: 19,
  dYaw: 20,
  dPitch: 21,
  /** The way they asked to go: ahead and right of the body, each -1..1. */ inF: 22,
  inR: 23,
  /** Seconds since the last key, finger or mouse of any kind. */ idleS: 24,
  hourSin: 25,
  hourCos: 26,
  /** WEATHERS */ weather: 27,
  /** 1 for ground never stood on, towards 0 for ground stood on long. */ novelty: 28,
  /** Metres to the border of the land one may walk on, and to the nearest water. */ edgeM: 29,
  waterM: 30,
  /** Metres free in eight directions, from straight ahead clockwise. */ free: 31,
  /** How many of the village could see. */ watchers: 39,
  /** SOURCE */ source: 40,
  /** How many things follow. */ n: 41,
  /** The act begun in this tick: at which thing, of which kind, which of its verbs + 1. 0 for none. */ begunSlot: 42,
  begunKind: 43,
  begunVerb: 44,
  /** The slot of the thing looked at (nearest the middle of the screen), 0 for none. */ look: 45,
  /** 1 while a line of someone else's waits for an answer. */ awaited: 46,
  /** A talk ended in this tick: 1 they ended it, 2 the other did. */ ended: 47,
} as const;
export const HEAD = 48;

/** A thing, `SIZE` numbers each, after the head. */
export const O = {
  /** kinds.ts `kindNo`; 0 is no thing. */ kind: 0,
  /** From the way the body faces. */ bearing: 1,
  /** From the middle of the screen. */ screen: 2,
  distM: 3,
  /** Metres a second it comes nearer. */ closing: 4,
  /** 1 when it is turned to the body, -1 when it has its back to it, 0 for what has no front. */ faces: 5,
  /** How long it has been in view, and how long it has been looked at in all, seconds. */ seenS: 6,
  lookedS: 7,
  /** Which of its verbs can be done now, one bit each. */ verbs: 8,
  /** Something was done at it, or said to it, before. */ met: 9,
  /** Its number within this session. Never shown to the network. */ slot: 10,
  /** How fast it moves itself. */ speed: 11,
} as const;
export const SIZE = 12;
/** Numbers in a whole row. */
export const TICK = HEAD + THINGS * SIZE;

export const STATES = ["idle", "walk", "run", "jump", "turn", "activity"] as const;
export const WEATHERS = ["clear", "cloudy", "rain", "storm", "fog", "snow"] as const;
/** Whose hand was on the body. Only `person` is ever learned from. */
export const SOURCE = { person: 0, echo: 1, away: 2 } as const;

export const newTick = (): Float32Array => new Float32Array(TICK);

// ── the packed form ─────────────────────────────────────────────────────────────

const PACKED_HEAD = 64;
const PACKED_THING = 14;
export const PACKED = PACKED_HEAD + THINGS * PACKED_THING;

const int = (v: number, lo: number, hi: number): number => (v > hi ? hi : v < lo ? lo : Math.round(v) || 0);
const i16 = (v: number): number => int(v, -32768, 32767);
const u16 = (v: number): number => int(v, 0, 65535);
const i8 = (v: number): number => int(v, -127, 127);
const u8 = (v: number): number => int(v, 0, 255);
/** A long time kept in one byte: fine near nothing, coarse after an hour. */
const toLog = (s: number): number => u8(Math.log1p(Math.max(0, s)) * 30);
const ofLog = (b: number): number => Math.expm1(b / 30);

/** Write a row into 400 bytes at `o`. */
export function pack(r: Float32Array, d: DataView, o = 0): void {
  d.setUint32(o, int(r[T.t] * 100, 0, 4294967295), true);
  d.setUint8(o + 4, (r[T.run] ? 1 : 0) | (r[T.jump] ? 2 : 0) | (r[T.holding] ? 4 : 0) | (r[T.seated] ? 8 : 0) | (r[T.aboard] ? 16 : 0) | (r[T.indoors] ? 32 : 0) | (r[T.talking] ? 64 : 0) | (r[T.awaited] ? 128 : 0));
  d.setUint8(o + 5, (r[T.state] & 15) | (r[T.source] << 4));
  d.setUint16(o + 6, u16(r[T.act]), true);
  d.setUint8(o + 8, u8(r[T.actK] * 255));
  d.setUint8(o + 9, u8(r[T.n]));
  d.setUint8(o + 10, u8(r[T.weather]));
  d.setUint8(o + 11, u8(r[T.watchers]));
  d.setInt16(o + 12, i16(r[T.speed] * 1000), true);
  d.setInt16(o + 14, i16(r[T.turn] * 10000), true);
  d.setUint16(o + 16, u16(r[T.stillS] * 10), true);
  d.setUint16(o + 18, u16(r[T.goingS] * 10), true);
  d.setInt16(o + 20, i16(r[T.stepF] * 10000), true);
  d.setInt16(o + 22, i16(r[T.stepR] * 10000), true);
  d.setInt16(o + 24, i16(r[T.yawRel] * 10000), true);
  d.setInt16(o + 26, i16(r[T.pitch] * 10000), true);
  d.setUint16(o + 28, u16(r[T.zoom] * 100), true);
  d.setInt16(o + 30, i16(r[T.dYaw] * 10000), true);
  d.setInt16(o + 32, i16(r[T.dPitch] * 10000), true);
  d.setInt8(o + 34, i8(r[T.inF] * 100));
  d.setInt8(o + 35, i8(r[T.inR] * 100));
  d.setUint16(o + 36, u16(r[T.idleS] * 10), true);
  d.setInt8(o + 38, i8(r[T.hourSin] * 127));
  d.setInt8(o + 39, i8(r[T.hourCos] * 127));
  d.setUint8(o + 40, u8(r[T.novelty] * 255));
  d.setUint8(o + 41, u8(r[T.ended]));
  d.setUint16(o + 42, u16(r[T.edgeM] * 10), true);
  d.setUint16(o + 44, u16(r[T.waterM] * 10), true);
  for (let i = 0; i < 8; i++) d.setUint8(o + 46 + i, u8(r[T.free + i] * 10));
  d.setUint16(o + 54, u16(r[T.begunSlot]), true);
  d.setUint8(o + 56, u8(r[T.begunKind]));
  d.setUint8(o + 57, u8(r[T.begunVerb]));
  d.setUint16(o + 58, u16(r[T.look]), true);
  d.setUint32(o + 60, 0, true);
  const n = r[T.n];
  for (let i = 0; i < THINGS; i++) {
    const p = o + PACKED_HEAD + i * PACKED_THING, q = HEAD + i * SIZE;
    if (i >= n) {
      for (let b = 0; b < PACKED_THING; b++) d.setUint8(p + b, 0);
      continue;
    }
    d.setUint8(p, u8(r[q + O.kind]));
    d.setInt8(p + 1, i8((r[q + O.bearing] / Math.PI) * 127));
    d.setInt8(p + 2, i8((r[q + O.screen] / Math.PI) * 127));
    d.setUint16(p + 3, u16(r[q + O.distM] * 100), true);
    d.setInt8(p + 5, i8(r[q + O.closing] * 20));
    d.setInt8(p + 6, i8(r[q + O.faces] * 127));
    d.setUint8(p + 7, toLog(r[q + O.seenS]));
    d.setUint8(p + 8, toLog(r[q + O.lookedS]));
    d.setUint8(p + 9, u8(r[q + O.verbs]));
    d.setUint8(p + 10, r[q + O.met] ? 1 : 0);
    d.setUint16(p + 11, u16(r[q + O.slot]), true);
    d.setUint8(p + 13, u8(r[q + O.speed] * 20));
  }
}

/** Read 400 bytes at `o` back into a row. */
export function unpack(d: DataView, o: number, r: Float32Array): void {
  const f = d.getUint8(o + 4), s = d.getUint8(o + 5);
  r[T.t] = d.getUint32(o, true) / 100;
  r[T.run] = f & 1;
  r[T.jump] = (f >> 1) & 1;
  r[T.holding] = (f >> 2) & 1;
  r[T.seated] = (f >> 3) & 1;
  r[T.aboard] = (f >> 4) & 1;
  r[T.indoors] = (f >> 5) & 1;
  r[T.talking] = (f >> 6) & 1;
  r[T.awaited] = (f >> 7) & 1;
  r[T.state] = s & 15;
  r[T.source] = s >> 4;
  r[T.act] = d.getUint16(o + 6, true);
  r[T.actK] = d.getUint8(o + 8) / 255;
  r[T.n] = d.getUint8(o + 9);
  r[T.weather] = d.getUint8(o + 10);
  r[T.watchers] = d.getUint8(o + 11);
  r[T.speed] = d.getInt16(o + 12, true) / 1000;
  r[T.turn] = d.getInt16(o + 14, true) / 10000;
  r[T.stillS] = d.getUint16(o + 16, true) / 10;
  r[T.goingS] = d.getUint16(o + 18, true) / 10;
  r[T.stepF] = d.getInt16(o + 20, true) / 10000;
  r[T.stepR] = d.getInt16(o + 22, true) / 10000;
  r[T.yawRel] = d.getInt16(o + 24, true) / 10000;
  r[T.pitch] = d.getInt16(o + 26, true) / 10000;
  r[T.zoom] = d.getUint16(o + 28, true) / 100;
  r[T.dYaw] = d.getInt16(o + 30, true) / 10000;
  r[T.dPitch] = d.getInt16(o + 32, true) / 10000;
  r[T.inF] = d.getInt8(o + 34) / 100;
  r[T.inR] = d.getInt8(o + 35) / 100;
  r[T.idleS] = d.getUint16(o + 36, true) / 10;
  r[T.hourSin] = d.getInt8(o + 38) / 127;
  r[T.hourCos] = d.getInt8(o + 39) / 127;
  r[T.novelty] = d.getUint8(o + 40) / 255;
  r[T.ended] = d.getUint8(o + 41);
  r[T.edgeM] = d.getUint16(o + 42, true) / 10;
  r[T.waterM] = d.getUint16(o + 44, true) / 10;
  for (let i = 0; i < 8; i++) r[T.free + i] = d.getUint8(o + 46 + i) / 10;
  r[T.begunSlot] = d.getUint16(o + 54, true);
  r[T.begunKind] = d.getUint8(o + 56);
  r[T.begunVerb] = d.getUint8(o + 57);
  r[T.look] = d.getUint16(o + 58, true);
  const n = r[T.n];
  for (let i = 0; i < THINGS; i++) {
    const p = o + PACKED_HEAD + i * PACKED_THING, q = HEAD + i * SIZE;
    if (i >= n) {
      r.fill(0, q, q + SIZE);
      continue;
    }
    r[q + O.kind] = d.getUint8(p);
    r[q + O.bearing] = (d.getInt8(p + 1) / 127) * Math.PI;
    r[q + O.screen] = (d.getInt8(p + 2) / 127) * Math.PI;
    r[q + O.distM] = d.getUint16(p + 3, true) / 100;
    r[q + O.closing] = d.getInt8(p + 5) / 20;
    r[q + O.faces] = d.getInt8(p + 6) / 127;
    r[q + O.seenS] = ofLog(d.getUint8(p + 7));
    r[q + O.lookedS] = ofLog(d.getUint8(p + 8));
    r[q + O.verbs] = d.getUint8(p + 9);
    r[q + O.met] = d.getUint8(p + 10);
    r[q + O.slot] = d.getUint16(p + 11, true);
    r[q + O.speed] = d.getUint8(p + 13) / 20;
  }
}
