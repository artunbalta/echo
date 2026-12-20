/** The mathematics of the point, checked by numbers (docs/MATH.md gives the proofs). */
import test from "node:test";
import assert from "node:assert/strict";
import { A, AT, OUT, POINT, Point, SAME_W, Z, gauss, rng, soft, surprise, type Hyper } from "../src/index";

const H: Hyper = { l2: 20, s2: 1, slow: 0.3, fast: 0, every: 0, act: 1, goal: 1, people: 1 };
const near = (z: Float32Array, r: () => number, d: number) => z.map((v) => v + gauss(r) * d) as Float32Array;
const some = (r: () => number) => Float32Array.from({ length: Z }, () => gauss(r));
const k = (x: Float32Array, y: Float32Array, l2: number) => Math.exp(-x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0) / (2 * l2));

test("a push at z moves what is said at every z' by exactly rate * e * k(z, z')", () => {
  const r = rng(3), p = new Point(H), e = new Float32Array(OUT), z = some(r);
  for (let c = 0; c < AT.rate; c++) e[c] = gauss(r);
  p.ask(z);
  p.push(z, e, "body");
  for (let i = 0; i < 50; i++) {
    const q = near(z, r, 0.4);
    p.ask(q);
    const g = p.lean();
    for (const c of [0, 5, 40, 79]) assert.ok(Math.abs(g[c] - 0.3 * e[c] * k(z, q, H.l2)) < 1e-6);
  }
  assert.ok(p.near === 0 && p.n === 1);
});

test("joining a near moment is the closest the sum can come to the push itself", () => {
  // the projection of k(z, .) on the span of k(z_j, .) is k(z, z_j) k(z_j, .): any other factor is further off
  const r = rng(5), zj = some(r), z = near(zj, r, 0.25), kk = k(z, zj, H.l2);
  assert.ok(kk > POINT.same && kk < 1);
  const off = (f: number) => 1 - 2 * f * kk + f * f;
  assert.ok(off(kk) <= off(kk - 0.01) && off(kk) <= off(kk + 0.01) && off(kk) <= off(1));
  const p = new Point(H), e = new Float32Array(OUT);
  e[3] = 1;
  p.ask(zj), p.push(zj, e, "body");
  const before = p.slow[3];
  p.ask(z), p.push(z, e, "body");
  assert.equal(p.n, 1);
  assert.ok(Math.abs(p.slow[3] - before - (0.3 * kk) / Math.sqrt(1 + 1 / POINT.wear)) < 1e-6);
});

test("weighing change more does not bend the truth: the expected push is zero exactly at the true chances", () => {
  const r = rng(7), n = 6, truth = Float32Array.from({ length: n }, (_, i) => Math.exp(gauss(r)) * (i === 2 ? 20 : 1));
  const s = truth.reduce((x, y) => x + y, 0), P = truth.map((v) => v / s) as Float32Array;
  const mean = (p: Float32Array) => {
    const m = new Float64Array(n), e = new Float32Array(n);
    for (let y = 0; y < n; y++) surprise(p, 0, n, y, 2, e, 0), e.forEach((v, i) => (m[i] += P[y] * v));
    return m;
  };
  for (const v of mean(P)) assert.ok(Math.abs(v) < 1e-7, `${v}`);
  // what the plain rule (weigh the moment, not the guess) would have settled at: changes 1/0.6 too likely
  const bent = P.map((v, i) => v * (i === 2 ? SAME_W : 1)) as Float32Array, t = bent.reduce((x, y) => x + y, 0);
  const plain = new Float64Array(n);
  for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) plain[i] += P[y] * (y === 2 ? SAME_W : 1) * ((i === y ? 1 : 0) - bent[i] / t);
  for (const v of plain) assert.ok(Math.abs(v) < 1e-7);
  assert.ok(Math.abs(bent[0] / t / P[0] - 1) > 0.05, "so it would have been wrong");
});

test("it comes to the true chances of a person, and says in how many directions there is evidence", () => {
  const r = rng(11), p = new Point({ ...H, every: 0.02 }), e = new Float32Array(OUT);
  const places = [some(r), some(r), some(r)], P = places.map(() => {
    const v = Float32Array.from({ length: A }, () => gauss(r) * 1.2);
    soft(v, 0, A);
    return v;
  });
  const said = (z: Float32Array) => {
    p.ask(z);
    const g = p.lean().slice(0, A);
    soft(g, 0, A);
    return g;
  };
  for (let t = 0; t < 30000; t++) {
    const i = t % 3, z = near(places[i], r, 0.05);
    let u = r(), y = 0;
    while ((u -= P[i][y]) > 0 && y < A - 1) y++;
    p.ask(z);
    const g = p.lean().slice(0, A);
    soft(g, 0, A);
    surprise(g, 0, A, y, 0, e, 0);
    p.push(z, e, "body");
  }
  places.forEach((z, i) => {
    const g = said(z), kl = P[i].reduce((s, v, a) => s + v * Math.log2(v / g[a]), 0);
    assert.ok(kl < 0.06, `place ${i}: ${kl} bits off`);
  });
  const ways = p.settle();
  assert.ok(ways > 2.9 && ways <= p.n + 1e-6, `${ways} of ${p.n}`);
  assert.ok(p.sure(places[0]) > 0.95);
  assert.ok(p.sure(some(r).map((v) => v * 6) as Float32Array) < 0.01, "never seen: not sure");
});

test("the Bayes side is the textbook's: tr(K (K + S)^-1) and k (K + S)^-1 k", () => {
  const r = rng(13), p = new Point(H), e = new Float32Array(OUT).fill(0.1), n = 40;
  for (let i = 0; i < n; i++) {
    const z = some(r);
    for (let c = 0; c < 1 + (i % 7) * 10; c++) p.ask(z), p.push(z, e, "body");
  }
  const ways = p.settle(), q = near(p.z.slice(0, Z), r, 0.3), got = p.sure(q);
  // by Gauss-Jordan on the same matrix
  const row = (i: number) => p.z.slice(i * Z, (i + 1) * Z), S = Array.from({ length: p.n }, (_, i) => POINT.noise / Math.max(1, p.counts[i * 4] / 10));
  const M = Array.from({ length: p.n }, (_, i) => Array.from({ length: p.n }, (_, j) => k(row(i), row(j), H.l2) + (i === j ? S[i] : 0)));
  const I = M.map((m, i) => m.map((_, j) => (i === j ? 1 : 0)));
  for (let c = 0; c < p.n; c++) {
    const d = M[c][c];
    for (let j = 0; j < p.n; j++) (M[c][j] /= d), (I[c][j] /= d);
    for (let i = 0; i < p.n; i++) if (i !== c) {
      const f = M[i][c];
      for (let j = 0; j < p.n; j++) (M[i][j] -= f * M[c][j]), (I[i][j] -= f * I[c][j]);
    }
  }
  let t = 0, c = 0;
  const kq = Array.from({ length: p.n }, (_, i) => k(row(i), q, H.l2));
  for (let i = 0; i < p.n; i++) {
    for (let j = 0; j < p.n; j++) (t += I[i][j] * k(row(i), row(j), H.l2)), (c += kq[i] * I[i][j] * kq[j]);
  }
  assert.ok(Math.abs(ways - t) < 1e-3, `${ways} ${t}`);
  assert.ok(Math.abs(got - c) < 1e-4, `${got} ${c}`);
});

test("half of who they are fades in 120 days, half of today in 20 minutes, and today ends at the door", () => {
  const r = rng(17), p = new Point({ ...H, fast: 0.1 }), z = some(r), e = new Float32Array(OUT);
  e[0] = 1;
  p.ask(z), p.push(z, e, "body");
  const s = p.slow[0], f = p.fast[0];
  p.fade(20 * 60);
  assert.ok(Math.abs(p.fast[0] / f - 0.5) < 1e-6 && Math.abs(p.slow[0] / s - 1) < 1e-3);
  p.leave();
  p.fade(120 * 86400);
  assert.ok(p.fast[0] === 0 && Math.abs(p.slow[0] / s - 0.5) < 1e-3);
});

test("it never holds more than its room, and what leaves is what held least", () => {
  const r = rng(19), p = new Point(H, 16), e = new Float32Array(OUT);
  for (let i = 0; i < 16; i++) (e[0] = i === 4 ? 0.01 : 1), p.ask(some(r)), p.push(some(r), e, "body");
  const weak = p.z.slice(4 * Z, 5 * Z), z = some(r);
  e[0] = 1;
  p.ask(z), p.push(z, e, "body");
  assert.equal(p.n, 16);
  assert.notDeepEqual(p.z.slice(4 * Z, 5 * Z), weak);
});

test("512 moments: a second of play costs a few milliseconds", () => {
  const r = rng(23), p = new Point({ ...H, l2: 3 }), e = new Float32Array(OUT).fill(0.01);
  for (let i = 0; i < 600; i++) { const z = some(r); p.ask(z), p.push(z, e, "body"); }
  assert.equal(p.n, 512);
  const z = Array.from({ length: 20 }, () => some(r)), go = () => {
    const t0 = performance.now();
    for (let i = 0; i < 100; i++) p.ask(z[i % 20]), p.lean(), p.ask(z[i % 20]), p.lean(), p.push(z[i % 20], e, "body");
    return (performance.now() - t0) / 10;
  };
  go();
  const ms = go();
  assert.ok(ms < 15, `${ms.toFixed(1)} ms for ten ticks`);
  const t0 = performance.now();
  p.settle();
  assert.ok(performance.now() - t0 < 1500);
});
