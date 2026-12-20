import { clamp } from './math.ts';
import type { Interval } from './metrics.ts';

/** 95 times in a hundred */ const Z = 1.959964;
/**
 * How far the true share could be from the one that was counted, by Wilson's method. Unlike the usual plus and minus it stays honest for
 * a handful, and when all of them were right or none.
 */
export function wilson(k: number, n: number, z = Z): Interval | null {
  if (!n) return null;
  const p = k / n,
    zz = z * z,
    d = 1 + zz / n;
  const mid = (p + zz / (2 * n)) / d,
    half = (z * Math.sqrt((p * (1 - p)) / n + zz / (4 * n * n))) / d;
  return [clamp(mid - half, 0, 1), clamp(mid + half, 0, 1)];
}

/**
 * How far apart two shares lie that were counted on different things, the second less the first: Newcombe's way, from the two ranges of
 * Wilson's. It holds for small counts and for none at all, where the usual one breaks down.
 */
export function apart(
  k1: number,
  n1: number,
  k2: number,
  n2: number,
  z = Z,
): { by: number; ci: Interval } | null {
  const a = wilson(k1, n1, z),
    b = wilson(k2, n2, z);
  if (!a || !b) return null;
  const p = k1 / n1,
    q = k2 / n2,
    by = q - p;
  return {
    by,
    ci: [
      clamp(by - Math.hypot(q - b[0], a[1] - p), -1, 1),
      clamp(by + Math.hypot(b[1] - q, p - a[0]), -1, 1),
    ],
  };
}

/** The same questions guessed twice, by two who do not know each other's guess. Only where one of them alone was right do they differ. */
export interface Pairs {
  n: number;
  /** only the first was right */ first: number;
  /** only the second was right */ second: number;
}
/**
 * How many points the first was better, over kinds of question that were looked at more or less closely: each kind counts for as many
 * questions as there really were of it (`of`), and not for as many as happened to be checked. The range is Bonett and Price's for paired
 * shares, added up over the kinds. Null when a kind that came up was never checked: then nothing can be said about the whole.
 */
export function gap(kinds: (Pairs & { of: number })[], z = Z): { by: number; ci: Interval } | null {
  const here = kinds.filter((k) => k.of > 0);
  const all = here.reduce((a, k) => a + k.of, 0);
  if (!all || here.some((k) => !k.n)) return null;
  let by = 0,
    mid = 0,
    v = 0;
  for (const k of here) {
    const w = k.of / all,
      a = (k.first + 1) / (k.n + 2),
      b = (k.second + 1) / (k.n + 2);
    by += (w * (k.first - k.second)) / k.n;
    mid += w * (a - b);
    v += (w * w * (a + b - (a - b) ** 2)) / (k.n + 2);
  }
  const half = z * Math.sqrt(v);
  return { by, ci: [clamp(mid - half, -1, 1), clamp(mid + half, -1, 1)] };
}

/** The 97.5th percentile of Student's t (or the one that goes with another `z`), by Fisher's expansion about the normal one: right to a hundredth from three degrees on. */
export const tOf = (df: number, z = Z): number => {
  const z3 = z ** 3,
    z5 = z ** 5,
    z7 = z ** 7,
    z9 = z ** 9;
  return (
    z +
    (z3 + z) / (4 * df) +
    (5 * z5 + 16 * z3 + 3 * z) / (96 * df ** 2) +
    (3 * z7 + 19 * z5 + 17 * z3 - 15 * z) / (384 * df ** 3) +
    (79 * z9 + 776 * z7 + 1482 * z5 - 1920 * z3 - 945 * z) / (92160 * df ** 4)
  );
};
/**
 * How far ahead on average, when the differences come in bunches: several guesses about one change, or all of one person's. Those of a
 * bunch rise and fall together, so the range is worked out from how far the bunches lie apart, and not from how many guesses there were.
 */
export function ahead(bunches: number[][]): { by: number; ci: Interval; half: number } | null {
  const full = bunches.filter((b) => b.length);
  const n = full.reduce((a, b) => a + b.length, 0),
    g = full.length;
  if (g < 2) return null;
  const by = full.reduce((a, b) => a + b.reduce((x, d) => x + d, 0), 0) / n;
  const v = full.reduce((a, b) => a + b.reduce((x, d) => x + d - by, 0) ** 2, 0);
  const half = (tOf(g - 1) * Math.sqrt((v * g) / (g - 1))) / n;
  return { by, half, ci: [clamp(by - half, -1, 1), clamp(by + half, -1, 1)] };
}
