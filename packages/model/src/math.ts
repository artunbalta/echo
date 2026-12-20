export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const logit = (p: number): number => Math.log(p / (1 - p));
export const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));
const G = [
  676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905,
  -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];
export function lnGamma(z: number): number {
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
  z -= 1;
  let x = 0.99999999999980993;
  for (let i = 0; i < 8; i++) x += G[i]! / (z + i + 1);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
export const lnBeta = (a: number, b: number): number => lnGamma(a) + lnGamma(b) - lnGamma(a + b);
/** Regularised incomplete beta: the chance that a Beta(a, b) value is below x. */
export function betaCdf(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(a * Math.log(x) + b * Math.log(1 - x) - lnBeta(a, b));
  if (x > (a + 1) / (a + b + 2)) return 1 - betaCdf(1 - x, b, a);
  let c = 1,
    d = 1 - ((a + b) * x) / (a + 1);
  d = 1 / (Math.abs(d) < 1e-300 ? 1e-300 : d);
  let h = d;
  for (let m = 1; m < 400; m++) {
    const m2 = 2 * m;
    let n = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + n * d;
    c = 1 + n / c;
    d = 1 / (Math.abs(d) < 1e-300 ? 1e-300 : d);
    if (Math.abs(c) < 1e-300) c = 1e-300;
    h *= d * c;
    n = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + n * d;
    c = 1 + n / c;
    d = 1 / (Math.abs(d) < 1e-300 ? 1e-300 : d);
    if (Math.abs(c) < 1e-300) c = 1e-300;
    const e = d * c;
    h *= e;
    if (Math.abs(e - 1) < 1e-12) break;
  }
  return (front * h) / a;
}
export function betaQuantile(q: number, a: number, b: number): number {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2;
    if (betaCdf(m, a, b) < q) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
/** A small seeded generator, so a report gives the same interval twice. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
