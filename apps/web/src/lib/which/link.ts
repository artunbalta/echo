/**
 * "Which one is you?": two echoes walked the same forty seconds, and a friend says which is whose. Here is the test as it
 * travels: in the link, behind the #.
 *
 * OF TWO KINDS, and one bit says which. In the first the other echo is somebody invented's, and all a friend can show is
 * that a person's echo can be told from an invented one's: a game. In the second a friend who plays too has put an echo of
 * their own in the invented one's place (`instead`, walk.ts), and then it is two people that are told apart.
 *
 * NO SERVER EVER HAS IT. What follows a # stays in the browser that opens the link. Two walks of two hundred poses, the
 * hour and the place they begin at, a first name if one was typed, and which of the two is theirs; nothing of anybody's
 * record, because what is in it is what two echoes did in a village without a screen (`walk.ts`).
 *
 * SMALL ENOUGH FOR A MESSAGE. Five poses a second, four bytes each: how far east and south since the last one, which way
 * the body faces, which way the eye. What is rounded off one step is added to the next, so a walk ends where it ended.
 *
 * The answer is put out of sight and no more than that: it is a game between friends.
 */
import { fnv } from "@echo/brain";

/** Poses a second, and how many: forty seconds. */
export const POSES_HZ = 5;
export const POSES = 200;
/** The least somebody must have played before there is anything of them to tell, in ticks: ten minutes. */
export const LEAST_TICKS = 6000;
export const NAME_MOST = 24;

/** What a body is doing besides going somewhere. */
export const DOES = { nothing: 0, sits: 1, acts: 2 } as const;

/** Metres, x east, y south, from the well; headings as everywhere: 0 east, a quarter turn south. One more pose than steps. */
export interface Walk {
  x: Float32Array;
  y: Float32Array;
  heading: Float32Array;
  eye: Float32Array;
  does: Uint8Array;
}
export interface Which {
  /** The dice of both walks, 16 bits: what the line that is sent back names it by. */
  seed: number;
  hour: number;
  name: string;
  walks: [Walk, Walk];
  /** Which of the two is theirs: the one whose name it is. */
  mine: 0 | 1;
  /** The other is a person's too, and nobody invented. */
  real: boolean;
}

export const blankWalk = (n = POSES + 1): Walk => ({ x: new Float32Array(n), y: new Float32Array(n), heading: new Float32Array(n), eye: new Float32Array(n), does: new Uint8Array(n) });

const VERSION = 1;
/** One part of a byte, metres: the fastest anybody goes between two poses is 0.84 m. */
const STEP = 1 / 140;
const TURN = 2 * Math.PI;
const turnIn = (a: number): number => Math.round(((((a % TURN) + TURN) % TURN) / TURN) * 256) & 255;
const turnOut = (b: number): number => (b / 256) * TURN;
const HEAD = 11;

/** A name is a word or two that somebody typed: one line, no more than fits, nothing that is not a letter. */
export const nameOf = (typed: string): string => [...typed.replace(/[\p{C}\p{Z}]+/gu, " ").trim()].slice(0, NAME_MOST).join("");

export function pack(w: Which): string {
  const name = new TextEncoder().encode(nameOf(w.name)), n = w.walks[0].x.length - 1, each = 4 * n + Math.ceil((n + 1) / 4) + 2;
  const out = new Uint8Array(HEAD + name.length + 2 * each + 2), d = new DataView(out.buffer);
  out[0] = VERSION;
  d.setUint16(1, w.seed);
  out[3] = Math.round(w.hour * 10);
  d.setInt16(4, Math.round(w.walks[0].x[0]! * 100));
  d.setInt16(6, Math.round(w.walks[0].y[0]! * 100));
  out[9] = n;
  out[10] = name.length;
  out.set(name, HEAD);
  let o = HEAD + name.length;
  for (const k of w.walks) {
    out[o++] = turnIn(k.heading[0]!);
    out[o++] = turnIn(k.eye[0]!);
    let x = d.getInt16(4) / 100, y = d.getInt16(6) / 100;
    const step = (to: number, from: number) => Math.max(-127, Math.min(127, Math.round((to - from) / STEP)));
    for (let i = 1; i <= n; i++, o += 4) {
      const dx = step(k.x[i]!, x), dy = step(k.y[i]!, y);
      (x += dx * STEP), (y += dy * STEP);
      d.setInt8(o, dx), d.setInt8(o + 1, dy);
      (out[o + 2] = turnIn(k.heading[i]!)), (out[o + 3] = turnIn(k.eye[i]!));
    }
    for (let i = 0; i <= n; i++) out[o + (i >> 2)]! |= k.does[i]! << (2 * (i & 3));
    o += Math.ceil((n + 1) / 4);
  }
  // put out of sight among what all the rest comes to
  out[8] = (w.mine ^ (sum(out, o) & 1)) | (w.real ? 2 : 0);
  d.setUint16(o, sum(out, o) & 0xffff);
  return b64(out);
}

/** The test in a link, or null when it is none: cut off on the way, or of another kind. */
export function unpack(text: string): Which | null {
  const b = bytes(text);
  if (!b || b.length < HEAD + 4 || b[0] !== VERSION) return null;
  const d = new DataView(b.buffer), n = b[9]!, named = b[10]!, each = 4 * n + Math.ceil((n + 1) / 4) + 2, end = HEAD + named + 2 * each;
  if (!n || b.length !== end + 2 || d.getUint16(end) !== (sum(b, end) & 0xffff)) return null;
  const hid = b[8]!;
  b[8] = 0;
  if (hid > 3) return null;
  const mine = ((hid & 1) ^ (sum(b, end) & 1)) as 0 | 1, x0 = d.getInt16(4) / 100, y0 = d.getInt16(6) / 100;
  let o = HEAD + named;
  const walks = [0, 1].map(() => {
    const k = blankWalk(n + 1);
    (k.x[0] = x0), (k.y[0] = y0), (k.heading[0] = turnOut(b[o++]!)), (k.eye[0] = turnOut(b[o++]!));
    let x = x0, y = y0;
    for (let i = 1; i <= n; i++, o += 4) {
      (x += d.getInt8(o) * STEP), (y += d.getInt8(o + 1) * STEP);
      (k.x[i] = x), (k.y[i] = y), (k.heading[i] = turnOut(b[o + 2]!)), (k.eye[i] = turnOut(b[o + 3]!));
    }
    for (let i = 0; i <= n; i++) k.does[i] = (b[o + (i >> 2)]! >> (2 * (i & 3))) & 3;
    o += Math.ceil((n + 1) / 4);
    return k;
  }) as [Walk, Walk];
  return { seed: d.getUint16(1), hour: b[3]! / 10, name: nameOf(new TextDecoder().decode(b.subarray(HEAD, HEAD + named))), walks, mine, real: !!(hid & 2) };
}

const sum = (b: Uint8Array, n: number): number => {
  let s = "";
  for (let i = 0; i < n; i++) s += String.fromCharCode(b[i]!);
  return fnv(s);
};
const b64 = (b: Uint8Array): string => {
  let s = "";
  for (const v of b) s += String.fromCharCode(v);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const bytes = (text: string): Uint8Array<ArrayBuffer> | null => {
  try {
    return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
};

// ── what comes back ─────────────────────────────────────────────────────────────

const four = (n: number): string => (n & 0xffff).toString(16).padStart(4, "0");
/** One answer, in a line to copy back. `friend`: any number of the page's own, so that the same line pasted twice counts once. */
export const lineOf = (right: boolean, { seed, real }: Pick<Which, "seed" | "real">, friend: number): string =>
  `which${real ? ", both real" : ""}: ${right ? 1 : 0} of 1 right, seed ${four(seed)}, answer ${four(friend)}`;

export interface Tally {
  right: number;
  of: number;
  /** With 95% confidence, one-sided, at least this share would be right (Clopper and Pearson). */
  least: number;
}
/** The lines that came back, counted, each kind for itself: they are two questions. Anything else in what was pasted is passed over. */
export function tally(pasted: string): { real: Tally; invented: Tally } {
  const seen = new Set<string>(), real = { right: 0, of: 0, least: 0 }, invented = { right: 0, of: 0, least: 0 };
  for (const m of pasted.matchAll(/which(, both real)?:\s*(\d{1,3}) of (\d{1,3}) right, seed ([0-9a-f]{4})(?:, answer ([0-9a-f]{4}))?/gi)) {
    const into = m[1] ? real : invented, k = Number(m[2]), n = Number(m[3]), tag = m[5] && `${!!m[1]}/${m[4]}/${m[5]}`.toLowerCase();
    if (!n || k > n || (tag && seen.has(tag))) continue;
    if (tag) seen.add(tag);
    (into.right += k), (into.of += n);
  }
  for (const t of [real, invented]) t.least = atLeast(t.right, t.of);
  return { real, invented };
}

/** The exact one-sided lower bound of a share: the p at which k or more of n would still come up once in twenty. */
export function atLeast(k: number, n: number, once = 0.05): number {
  if (!k || !n) return 0;
  const tail = (p: number): number => {
    // the chances of k, k + 1, ... n, each from the one before
    let t = 1, s = 0;
    for (let i = 1; i <= n - k; i++) t *= (k + i) / i;
    t *= p ** k * (1 - p) ** (n - k);
    for (let i = k; i <= n; i++) (s += t), (t *= ((n - i) / (i + 1)) * (p / (1 - p)));
    return s;
  };
  if (k === n) return once ** (1 / n);
  let lo = 0, hi = k / n;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    tail(mid) < once ? (lo = mid) : (hi = mid);
  }
  return lo;
}
