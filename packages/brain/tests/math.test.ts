/**
 * What docs/MATH.md claims, held by numbers. The number before each test is the section it belongs to.
 *
 * Where the code works in single precision, the same thing is worked out here a second time, in double, from the formula
 * in the text and not from the code: a test that asked the code what the code does would hold nothing.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  A, ACT_PSI, AT, B, CHI, E_AT, E_N, HZ, History, LOOK, Live, Net, OUT, PART, PARTS, POINT, PSI, Place, Player, Point, SAME_W, SECTORS, Score, SOURCE, T, THINGS, Waves, Ways, Whose, Z, always, byLuck, describe as tell, encodeF32,
  afterwards, gauss, guess, newDream, newEnc, newGuess, newSight, newTick, newTruth, noGoal, rng, somewhere, surprise, teachAct, teachGoal, teachPeople, teachSoon, together, type Dream, type Hyper, type Part, type Sight, type Truth,
} from "../src/index";
import { somebody } from "./helpers";

const net = new Net(JSON.parse(readFileSync(join(import.meta.dirname, "../weights/v0.json"), "utf8")));
const DT = 0.1, ln = Math.log, sum = (a: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };
const k = (x: ArrayLike<number>, y: ArrayLike<number>, l2: number, n = x.length) => { let d = 0; for (let i = 0; i < n; i++) d += (x[i] - y[i]) ** 2; return Math.exp(-d / (2 * l2)); };
const some = (r: () => number, n = Z) => Float32Array.from({ length: n }, () => gauss(r));
const near = (z: Float32Array, r: () => number, d: number) => z.map((v) => v + gauss(r) * d) as Float32Array;

interface M { sight: Sight; chi: Float32Array }
/** Every `step`th moment of somebody invented. */
function moments(seed: number, ticks: number, step: number): M[] {
  const out: M[] = [], h = new History();
  let i = 0;
  for (const r of somebody(seed, ticks)) {
    h.push(r);
    if (i++ % step) continue;
    const e = newEnc(), s = newSight(), chi = new Float32Array(THINGS * CHI);
    h.encode(r, e), net.see(e, r, s), tell(e, chi);
    out.push({ sight: s, chi });
  }
  return out;
}
/** Every answer there is to a moment, as the row it reads from the point (section 1): question, scores in general, rows. */
function answers({ sight: s, chi }: M): { general: number[]; rows: Float64Array[]; kind: "soft" | "one" | "rates"; get: (g: ReturnType<typeof newGuess>) => ArrayLike<number> }[] {
  const unit = (c: number) => { const d = new Float64Array(OUT); d[c] = 1; return d; };
  const thing = (from: number, i: number) => { const d = new Float64Array(OUT); for (let j = 0; j < CHI; j++) d[from + j] = chi[i * CHI + j]; return d; };
  const act = (i: number) => { const d = unit(AT.rate); for (let j = 0; j < PSI; j++) d[AT.act + j] = ACT_PSI[(s.pairAct[i] - 1) * PSI + j]; return d; };
  const of = <V>(n: number, f: (i: number) => V) => Array.from({ length: n }, (_, i) => f(i));
  return [
    { general: of(A, (i) => s.a[i]), rows: of(A, (i) => unit(AT.a + i)), kind: "soft", get: (g) => g.a },
    { general: [s.jump], rows: [unit(AT.jump)], kind: "one", get: (g) => [g.jump] },
    { general: of(B, (i) => s.b[i]), rows: of(B, (i) => unit(AT.b + i)), kind: "soft", get: (g) => g.b },
    { general: of(1 + s.n, (i) => s.look[i]), rows: of(1 + s.n, (i) => (i ? thing(AT.look, i - 1) : unit(AT.lookNone))), kind: "soft", get: (g) => g.look },
    { general: of(s.pairs, (i) => s.rate[i]), rows: of(s.pairs, act), kind: "rates", get: (g) => g.rate },
    { general: of(SECTORS + s.n, (i) => s.goal[i]), rows: of(SECTORS + s.n, (i) => (i < SECTORS ? unit(AT.place + i) : thing(AT.goal, i - SECTORS))), kind: "soft", get: (g) => g.goal },
    ...E_AT.map((from, q) => ({ general: of(E_N[q], (i) => s.e[from + i]), rows: of(E_N[q], (i) => unit(AT.e + from + i)), kind: "soft" as const, get: (g: ReturnType<typeof newGuess>) => g.e.subarray(from, from + E_N[q]) })),
  ];
}
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => { let s = 0; for (let i = 0; i < b.length; i++) s += a[i] * b[i]; return s; };
const softmax = (x: number[]) => { const m = Math.max(...x), e = x.map((v) => Math.exp(v - m)), t = sum(e); return e.map((v) => v / t); };

test("1. a person is one function F(moment, answer): everything the code says is people in general plus F, read at the answer's own row", () => {
  const live = new Live({ weights: net, rand: rng(1) });
  for (const r of somebody(2001, 4 * 60 * HZ)) live.step(r);
  const p = live.point, both = (p as unknown as { both: Float32Array }).both, every = (p as unknown as { everyBoth: Float32Array }).everyBoth, l2 = net.hyper.l2;
  let worst = 0, read = 0;
  for (const m of moments(2001, 900, 60)) {
    // F(z, d) = sum_j s^2 k(z_j, z) <alpha_j, d> + <b, d>
    const F = (d: Float64Array) => { let s = dot(every, d); for (let j = 0; j < p.n; j++) s += net.hyper.s2 * k(p.z.subarray(j * Z, (j + 1) * Z), m.sight.zn, l2) * dot(both.subarray(j * OUT, (j + 1) * OUT), d); return s; };
    p.ask(m.sight.zn);
    const g = guess(m.sight, m.chi, p.lean(), newGuess());
    for (const q of answers(m)) {
      const x = q.general.map((v, i) => v + F(q.rows[i])), want = q.kind === "soft" ? softmax(x) : q.kind === "one" ? [1 / (1 + Math.exp(-x[0]))] : x.map((v) => Math.exp(Math.min(3, v)));
      want.forEach((v, i) => ((worst = Math.max(worst, Math.abs(v - q.get(g)[i]))), read++));
    }
  }
  assert.ok(read > 2000 && worst < 2e-3, `${worst} over ${read}`); // k below 1e-4 is left out of the sum by the code: at most 512e-4 |alpha|
  // and |h|^2 = s^2 sum_ij k(z_i, z_j) <alpha_i, alpha_j>
  let n2 = 0;
  for (let i = 0; i < p.n; i++) for (let j = 0; j < p.n; j++) n2 += k(p.z.subarray(i * Z, (i + 1) * Z), p.z.subarray(j * Z, (j + 1) * Z), l2) * dot(both.subarray(i * OUT, (i + 1) * OUT), both.subarray(j * OUT, (j + 1) * OUT));
  assert.ok(Math.abs(Math.sqrt(n2) - p.size()) < 1e-3 * p.size(), `${Math.sqrt(n2)} ${p.size()}`);
});

interface Was { a: number; b: number; look: number }
/** The four losses, from the text: a weighted softmax with the weights inside the guess too, a coin, the point process, plain softmaxes. */
function losses(m: M, t: Truth, cur: Was): Record<Part, (g: Float64Array) => number> {
  const q = answers(m), scores = (i: number, g: Float64Array) => q[i].general.map((v, j) => v + dot(g, q[i].rows[j]));
  const soft = (i: number, y: number, c: number, g: Float64Array) => (c === y ? SAME_W : 1) * -ln(softmax(scores(i, g).map((v, j) => v + (j === c ? ln(SAME_W) : 0)))[y]);
  return {
    body: (g) => soft(0, t.a, cur.a, g) + ln(1 + Math.exp((t.jump ? -1 : 1) * scores(1, g)[0])) + soft(2, t.b, cur.b, g) + soft(3, t.look, cur.look, g),
    act: (g) => { const l = scores(4, g).map(Math.exp), all = sum(l); return t.act ? -ln(-Math.expm1(-DT * all)) - ln(l[t.act - 1] / all) : DT * all; },
    goal: (g) => soft(5, t.goal, -1, g),
    people: (g) => sum(E_N.map((_, i) => (t.e[i] < 0 ? 0 : soft(6 + i, t.e[i], -1, g)))),
  };
}
/** Something that could have happened at a moment, and what going on as it was would have been. */
function happened(m: M, r: () => number): { t: Truth; cur: Was } {
  const { sight: s } = m, die = (n: number) => Math.floor(r() * n);
  const t: Truth = { ...newTruth(), a: die(A), jump: die(2), b: die(B), look: die(1 + s.n), act: s.pairs ? die(1 + s.pairs) : -1, goal: die(SECTORS + s.n), e: Int8Array.from(E_N.map((n) => (r() < 0.3 ? -1 : die(n)))) };
  return { t, cur: { a: r() < 0.5 ? t.a : die(A), b: r() < 0.5 ? t.b : die(B), look: r() < 0.5 ? t.look : die(1 + s.n) } };
}
/** What the code teaches of one question at a moment, into `e`; false where it was not asked, or an act is at the ceiling of its rate. */
function teach(part: Part, m: M, now: ReturnType<typeof newGuess>, t: Truth, cur: Was, e: Float32Array, dream?: Dream): boolean {
  const { sight: s, chi } = m;
  if (part === "act" && (!s.pairs || now.rate.subarray(0, s.pairs).some((v) => v > Math.exp(3) - 1e-3))) return false;
  if (part === "body") teachSoon(now, t, chi, s.n, cur.a, cur.b, cur.look, e, new Float32Array(1 + THINGS + 64), dream);
  else if (part === "act") teachAct(now, s, t, e, dream);
  else if (part === "goal") teachGoal(now, t, chi, s.n, e, new Float32Array(1 + THINGS + 64), dream);
  else teachPeople(now, t, e, dream);
  return true;
}

test("3. each head's surprise is the downhill slope of the loss it stands for, number by number", () => {
  const r = rng(5), e = new Float32Array(OUT);
  let checked = 0, acts = 0;
  for (const m of [...moments(2003, 2400, 48), ...moments(2002, 2400, 48)]) {
    const g32 = Float32Array.from({ length: OUT }, () => gauss(r) * 0.3), { t, cur } = happened(m, r), loss = losses(m, t, cur), now = guess(m.sight, m.chi, g32, newGuess());
    for (const part of PARTS) {
      if (!teach(part, m, now, t, cur, e)) continue;
      if (part === "act") acts++;
      for (let c: number = PART[part].from; c < PART[part].to; c++) {
        const g = Float64Array.from(g32), h = 1e-4;
        g[c] += h;
        const up = loss[part](g);
        g[c] -= 2 * h;
        const slope = (loss[part](g) - up) / (2 * h);
        assert.ok(Math.abs(slope - e[c]) < 2e-5 * Math.max(1, Math.abs(slope)), `${part} ${c}: ${e[c]} against ${slope}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 5000 && acts > 5, `${checked} ${acts}`);
});

test("3. a push of any question with one right answer among several adds up to nothing: that direction cannot be seen", () => {
  const m = moments(2001, 600, 100)[4], t = { ...newTruth(), a: 3, jump: 0, b: 7, look: 1, goal: 2, e: Int8Array.from([1, -1, 4, 0]) }, e = new Float32Array(OUT), tmp = new Float32Array(1 + THINGS + 64), g = guess(m.sight, m.chi, null, newGuess());
  teachSoon(g, t, m.chi, m.sight.n, 0, 22, 0, e, tmp), teachGoal(g, t, m.chi, m.sight.n, e, tmp), teachPeople(g, t, e);
  // things: "none" and the fourteen groups, of which a thing has exactly one
  for (const of of [[AT.a, A], [AT.b, B], [AT.lookNone, 15], [AT.e, 8], [AT.e + 16, 10], [AT.e + 26, 2]]) assert.ok(Math.abs(sum(e.subarray(of[0], of[0] + of[1]))) < 1e-5, `${of}: ${sum(e.subarray(of[0], of[0] + of[1]))}`);
  assert.ok(Math.abs(sum(e.subarray(AT.place, AT.place + SECTORS)) + sum(e.subarray(AT.goal, AT.goal + 14))) < 1e-5);
});

test("4. the weighted surprise is all of WHICH change it was, and a little less than all of WHETHER one came", () => {
  const r = rng(7), n = 7, c = 3, e = new Float32Array(n);
  for (let go = 0; go < 200; go++) {
    const p = softmax(Array.from({ length: n }, (_, i) => gauss(r) * 1.5 + (i === c ? 2 : 0))), q = 1 - p[c], rho = SAME_W / (1 - (1 - SAME_W) * p[c]);
    for (let y = 0; y < n; y++) {
      surprise(Float32Array.from(p), 0, n, y, c, e, 0);
      for (let i = 0; i < n; i++) {
        const whether = ((y !== c ? 1 : 0) - q) * (i === c ? -1 : p[i] / q), which = y === c || i === c ? 0 : (i === y ? 1 : 0) - p[i] / q;
        assert.ok(Math.abs(e[i] - (rho * whether + which)) < 1e-6);
      }
    }
    assert.ok(rho >= SAME_W && rho < 1);
  }
  // where the plain rule (weigh the moment, leave the guess alone) comes to rest: odds of a change times 1/0.6, the chance itself by less
  const P = 0.9, rest = (0.6 * P) / (0.6 * P + (1 - P)), change = 1 - rest;
  assert.ok(Math.abs(change / rest / ((1 - P) / P) - 1 / 0.6) < 1e-12 && Math.abs(change / (1 - P) - 1 / (1 - 0.4 * P)) < 1e-12);
});

/** The size of sum_i a_i k(x_i, .) in the space: a and x row by row. */
function size2(x: Float32Array[], a: Float64Array[], l2: number): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) for (let j = 0; j <= i; j++) s += (i === j ? 1 : 2) * k(x[i], x[j], l2) * dot(a[i], a[j]);
  return s;
}

test("5. what a merge loses is the push times sqrt(1 - k^2), exactly; over many it adds up to no more than their sum", () => {
  const r = rng(11), H: Hyper = { l2: 20, s2: 1, slow: 0.05, fast: 0, every: 0, act: 1, goal: 1, people: 1 }, W = 12, one = new Point(H);
  const row = () => { const e = new Float32Array(OUT); for (let c = 0; c < W; c++) e[c] = gauss(r); return e; };
  const z0 = some(r), z1 = near(z0, r, 0.3), kk = k(z0, z1, H.l2), e0 = row(), e1 = row();
  one.ask(z0), one.push(z0, e0, "body"), one.ask(z1), one.push(z1, e1, "body");
  assert.ok(one.n === 1 && kk > POINT.same && kk < 0.97);
  const rate = 0.05 / Math.sqrt(1 + 1 / POINT.wear), cut = (a: ArrayLike<number>, f: number) => Float64Array.from({ length: W }, (_, c) => a[c] * f);
  const off = Math.sqrt(size2([z0, z1, z0], [cut(e0, 0.05), cut(e1, rate), cut(one.slow, -1)], H.l2));
  assert.ok(Math.abs(off - rate * Math.sqrt(dot(cut(e1, 1), cut(e1, 1)) * (1 - kk * kk))) < 1e-6, `${off}`);

  const p = new Point(H), homes = Array.from({ length: 12 }, () => some(r)), x: Float32Array[] = [], a: Float64Array[] = [], seen = new Map<number, number>();
  let most = 0;
  for (let t = 0; t < 500; t++) {
    const z = near(homes[t % 12], r, 0.22), e = row();
    p.ask(z);
    const { at, fresh } = p.push(z, e, "body"), sim = fresh ? 1 : k(p.z.subarray(at * Z, (at + 1) * Z), z, H.l2), n = fresh ? 0 : seen.get(at)!, step = 0.05 / Math.sqrt(1 + n / POINT.wear);
    seen.set(at, n + 1);
    x.push(z), a.push(cut(e, step));
    most += Math.sqrt(dot(a.at(-1)!, a.at(-1)!) * (1 - sim * sim));
  }
  for (let j = 0; j < p.n; j++) x.push(p.z.slice(j * Z, (j + 1) * Z)), a.push(cut(p.slow.subarray(j * OUT, j * OUT + W), -1));
  const lost = Math.sqrt(size2(x, a, H.l2));
  assert.ok(p.n > 12 && p.n < 400 && lost <= most * 1.0001 && lost > 0.01 * most, `${p.n} held, lost ${lost}, at most ${most}`);
});

/** The learner of section 6 with nothing left out: constant rate, every moment kept, the answer known at once. Double precision. */
function plain(T1: number, n: number, dim: number, l2: number, eta: number, answer: (p: number[], t: number, z: Float32Array) => number, r: () => number) {
  const zs: Float32Array[] = [], al: Float64Array[] = [], centres = Array.from({ length: 6 }, () => some(r, dim)), U = centres.map(() => Float64Array.from({ length: n }, () => gauss(r) * 0.8));
  const at = (x: Float32Array[], a: Float64Array[], z: Float32Array) => { const g = new Array(n).fill(0); x.forEach((y, j) => { const v = k(y, z, l2); for (let c = 0; c < n; c++) g[c] += v * a[j][c]; }); return g as number[]; };
  let lossF = 0, lossU = 0, loss0 = 0, steps2 = 0, kls = 0, kl0 = 0;
  for (let t = 0; t < T1; t++) {
    const z = near(centres[t % 6], r, 0.5), base = Array.from({ length: n }, (_, c) => Math.sin(c + t)), say = (g: number[]) => softmax(base.map((v, c) => v + g[c]));
    const p = say(at(zs, al, z)), u = say(at(centres, U, z)), o = softmax(base), y = answer(p, t, z), e = Float64Array.from({ length: n }, (_, c) => (c === y ? 1 : 0) - p[c]);
    lossF -= ln(p[y]), lossU -= ln(u[y]), loss0 -= ln(o[y]), (steps2 += dot(e, e)), (kls += sum(p.map((v, c) => v * ln(v / u[c])))), (kl0 += sum(p.map((v, c) => v * ln(v / o[c]))));
    zs.push(z), al.push(e.map((v) => v * eta) as Float64Array);
  }
  const F2 = size2(zs, al, l2), U2 = size2(centres, U, l2), diff = size2([...zs, ...centres], [...al, ...U.map((u) => u.map((v) => -v) as Float64Array)], l2);
  return { lossF, lossU, loss0, steps2, kls, kl0, F2, U2, diff };
}

test("6. the accounts of learning balance to the last digit, for any sequence and any rival", () => {
  for (const [name, seed] of [["by chance", 1], ["the least expected every time", 2], ["always the same", 3]] as const) {
    const r = rng(seed + 20), eta = 0.3, n = 8, d = rng(99);
    const s = plain(240, n, 6, 4, eta, (p) => (seed === 1 ? Math.floor(d() * n) : seed === 2 ? p.indexOf(Math.min(...p)) : 2), r);
    // sum of loss(F) - loss(U) = (|U|^2 - |U - F|^2) / 2 eta + eta/2 sum |e|^2 - sum KL(p_F | p_U)
    assert.ok(Math.abs(s.lossF - s.lossU - ((s.U2 - s.diff) / (2 * eta) + (eta / 2) * s.steps2 - s.kls)) < 1e-8, name);
    // against people in general (U = 0): what was gained is how far the point went, plus what every guess dared, less what the steps cost
    assert.ok(Math.abs(s.loss0 - s.lossF - (s.F2 / (2 * eta) + s.kl0 - (eta / 2) * s.steps2)) < 1e-8, name);
    // so it is never worse than this, whoever plays and however
    assert.ok(s.lossF <= (s.lossU + s.U2 / (2 * eta)) / (1 - 0.408 * eta) && s.lossF <= s.loss0 / (1 - 0.408 * eta), name);
  }
  // the constant: |1[y] - p|^2 <= 2 (1 - p_y)^2 <= 0.815 (-ln p_y)
  let most = 0;
  for (let p = 1e-4; p < 1; p += 1e-4) most = Math.max(most, (1 - p) ** 2 / -ln(p));
  assert.ok(most < 0.4075 && most > 0.407);
});

test("6. at each kind of moment that is held, what was done and what had been expected come to agree: its leaning is the sum of its own surprises, each by its rate and its nearness", () => {
  const live = new Live({ weights: net, rand: rng(1) }), p = live.point, h = net.hyper, push = p.push.bind(p), held = new Map<number, Float64Array>(), seen = new Map<string, number>();
  p.fade = () => {};
  let pushes = 0;
  p.push = (z, e, part, w = 1, drawn = null) => {
    const near = p.near < 0 ? 0 : p.k[p.near], to = push(z, e, part, w, drawn), kk = to.fresh ? 1 : near, name = `${to.at} ${PART[part].count}`, n = seen.get(name) ?? 0, a = held.get(to.at) ?? new Float64Array(2 * OUT), gain = part === "body" ? 1 : h[part];
    seen.set(name, n + 1), held.set(to.at, a), pushes++;
    for (let c = PART[part].from; c < PART[part].to; c++) (a[c] += (gain * h.slow * w * kk * e[c]) / Math.sqrt(1 + n / POINT.wear)), (a[OUT + c] += gain * h.fast * w * kk * e[c]);
    return to;
  };
  for (const r of somebody(7, 60 * HZ * 3)) live.step(r);
  let most = 0, size = 0;
  for (const [j, a] of held) for (let c = 0; c < OUT; c++) (most = Math.max(most, Math.abs(a[c] - p.slow[j * OUT + c]), Math.abs(a[OUT + c] - p.fast[j * OUT + c]))), (size = Math.max(size, Math.abs(a[c])));
  assert.ok(pushes > 1500 && held.size > 20 && held.size === p.n && size > 0.01, `${pushes} pushes on ${held.size} moments`);
  assert.ok(most < 1e-5, `off by ${most}, where the largest leaning is ${size}`);
});

test("6. a rate that never goes to nothing keeps shaking: at rest it costs (rate x ticks to an answer / 4)(1 - sum p^2) nats a tick", () => {
  for (const [P, eta, m] of [[[0.5, 0.3, 0.2], 0.02, 1], [[0.9, 0.05, 0.05], 0.02, 1], [[0.25, 0.25, 0.25, 0.25], 0.005, 10]] as const) {
    const r = rng(3), a = P.map((p) => ln(p)), T1 = 600000;
    let cost = 0, n = 0, y = 0;
    for (let t = 0; t < T1; t++) {
      if (t % m === 0) { let u = r(); for (y = 0; y < P.length - 1 && (u -= P[y]) > 0; y++); }
      const q = softmax(a);
      if (t > T1 / 10) (cost += P.reduce((s, p, i) => s + p * ln(p / q[i]), 0)), n++;
      for (let i = 0; i < a.length; i++) a[i] += eta * ((i === y ? 1 : 0) - q[i]);
    }
    const said = ((eta * m) / 4) * (1 - P.reduce((s, p) => s + p * p, 0));
    assert.ok(Math.abs(cost / n / said - 1) < 0.12, `${P}: ${cost / n} a tick where ${said} was said`);
  }
});

test("7. in how many directions there is evidence, and how well a moment is known: what exact Bayes says, by how far apart people lie", () => {
  const r = rng(27), e = new Float32Array(OUT), homes = Array.from({ length: 5 }, () => some(r)), seconds = [3, 10, 30, 60, 300], look = { free: 0.1 };
  for (const [ways, apart] of [[null, 1], [madeUp(9), 0.1]] as const) {
    const H: Hyper = { l2: 1, s2: 1, slow: 0.05, fast: 0, every: 0, act: 1, goal: 1, people: 1, look }, p = new Point(H, 512, ways);
    homes.forEach((z, i) => { for (let t = 0; t < seconds[i] * 10; t++) p.ask(z), p.push(z, e, "body"); });
    // moments with nothing to do with one another: each is as well known as its own looks make it, v / (v + 5 / seconds)
    const known = seconds.map((s) => apart / (apart + 5 / s)), got = p.settle() - (p.place?.known() ?? 0);
    assert.ok(Math.abs(got - sum(known)) < 1e-4, `${got} ${sum(known)}`);
    homes.forEach((z, i) => { p.ask(z); assert.ok(Math.abs((p as unknown as { sureOwn(): number }).sureOwn() - known[i]) < 1e-4); });
  }
  // and 5 / seconds is the spread a second's one look leaves where the answer's chance is near a quarter: worked out for one leaning of two answers
  const p1 = 0.28, exact = (n: number) => 1 / (n * p1 * (1 - p1));
  assert.ok(Math.abs(exact(1) / POINT.noise - 1) < 0.01);
});

test("8. two records of one way of being come to one point; another way of being comes to another", () => {
  const r = rng(31), H: Hyper = { l2: 20, s2: 1, slow: 0.02, fast: 0, every: 0.002, act: 1, goal: 1, people: 1 }, homes = [some(r), some(r), some(r), some(r)], n = 6;
  const being = () => homes.map(() => softmax(Array.from({ length: n }, () => gauss(r) * 0.8)));
  const live = (P: number[][], seed: number) => {
    const d = rng(seed), p = new Point(H), e = new Float32Array(OUT);
    for (let t = 0; t < 24000; t++) {
      const i = Math.floor(d() * 4), z = near(homes[i], d, 0.1);
      let u = d(), y = 0;
      while ((u -= P[i][y]) > 0 && y < n - 1) y++;
      p.ask(z);
      const g = Float32Array.from(softmax([...p.lean().slice(0, n)]));
      surprise(g, 0, n, y, 0, e, 0), p.push(z, e, "body");
    }
    return p;
  };
  const apart = (a: Point, b: Point) => Math.sqrt(homes.reduce((s, z) => { a.ask(z); const x = a.lean().slice(0, n); b.ask(z); const y = b.lean(); return s + sum(x.map((v, c) => (v - y[c]) ** 2)); }, 0));
  const P = being(), Q = being(), a = live(P, 1), b = live(P, 2), c = live(Q, 3), same = apart(a, b), other = Math.min(apart(a, c), apart(b, c));
  assert.ok(same < 0.35 * other, `${same.toFixed(3)} between two records of one, ${other.toFixed(3)} between two`);
});

test("9. the bound holds nineteen times in twenty on uneven, lopsided stretches", () => {
  const r = rng(41), runs = 500, gain = 0.04;
  let held = 0;
  for (let i = 0; i < runs; i++) {
    const s = new Score();
    for (let k1 = 0; k1 < 60; k1++) {
      // a stretch has its own number of moments and its own luck, with a long tail to one side
      const n = 1 + Math.floor(r() * 12), luck = (-ln(1 - r()) - 1) * 0.3;
      for (let j = 0; j < n; j++) { const d = gain + luck + gauss(r) * 0.5; s.add(0, [1, 1 + d, 1 + d, 1 + d], null, k1 * 10 + j * 0.1); }
    }
    assert.equal(s.stretches.length, 60);
    if (s.told("body").overAll!.general <= gain) held++;
  }
  assert.ok(held / runs > 0.92 && held / runs < 0.985, `${held / runs}`);
});

test("9. asked for every minute for two hours, the claim is wrongly made in fewer than one session of twenty; the bound for looking once, in far more", () => {
  const r = rng(43), runs = 240, minutes = 120;
  let wrong = 0, once = 0, found = 0;
  for (let i = 0; i < runs; i++) {
    const s = new Score(), real = new Score();
    let said = false, hasty = false;
    for (let m = 0; m < minutes; m++) {
      for (let k1 = 0; k1 < 18; k1++) {
        // the copycat and the other point are beaten by far and people in general not at all: the hardest case there is
        const d = (-ln(1 - r()) - 1) * 0.8 + gauss(r) * 0.6, t = m * 60 + k1 * 3.3;
        s.add(0, [1, 1.5, 1.5, 1.5], [1, 1 + d, 4, 4], t);
        if (m < 30 && i < 60) real.add(0, [1, 1.5, 1.5, 1.5], [1, 1.2 + d, 4, 4], t);
      }
      said ||= s.knows("body");
      const l = s.told("body").over;
      hasty ||= !!l && l.general > 0;
      if (m === 8) assert.ok(!s.knows("body") && !real.knows("body"), "nothing is said before ten minutes");
    }
    if (said) wrong++;
    if (hasty) once++;
    if (i < 60 && real.knows("body")) found++;
  }
  assert.ok(wrong / runs < 0.05 && once / runs > 0.15, `${wrong / runs} ${once / runs}`);
  assert.ok(found > 50, `a fifth of a bit is found within half an hour: ${found} of 60`);
  for (let m = 1; m < 400; m++) assert.ok(always(m) >= always(15) - 2e-3);
  assert.ok(Math.abs(always(15) - 2.78) < 0.01);
});

/** Ways to place j rooks, one for each kind at most: the j-th elementary symmetric polynomial of the parts. */
const rooks = (parts: number[]) => parts.reduce((e, m) => e.map((v, j) => v + (j ? e[j - 1] * m : 0)), [1, ...new Array(parts.length).fill(0)] as number[]);
const choose = (n: number, j: number) => { let c = 1; for (let i = 0; i < j; i++) c = (c * (n - i)) / (i + 1); return Math.round(c); };
const fact = (n: number): number => (n < 2 ? 1 : n * fact(n - 1));
/** Of all ways to hand ten names to ten days, in how many at least `need` days get the name their point was picked for; `parts`: how many days picked each point. */
function matched(parts: number[], need: number): number {
  const e = rooks(parts);
  let s = 0;
  for (let h = need; h <= parts.length; h++) for (let j = h; j <= parts.length; j++) s += (-1) ** (j - h) * choose(j, h) * e[j] * fact(10 - j);
  return s;
}
const partitions = (n: number, most = n): number[][] => (n ? Array.from({ length: Math.min(n, most) }, (_, i) => i + 1).flatMap((m) => partitions(n - m, m).map((p) => [m, ...p])) : [[]]);

test("9. T3 by luck: five of ten at most once in 274, and not once in 611 as ten coins of one in ten would have it", () => {
  const all = partitions(10).map((p) => matched(p, 5));
  assert.equal(all.length, 42);
  // and the code counts the same, for every way ten days can have picked ten points, and for as many right as you like
  for (const p of partitions(10)) for (const need of [1, 2, 5, 8]) { const picked = p.flatMap((m, j) => new Array(m).fill(j)); assert.ok(Math.abs(byLuck(picked, need) - matched(p, need) / fact(10)) < 1e-12, `${p} ${need}`); }
  assert.ok(byLuck([0, 1, 2], 0) === 1 && Math.abs(byLuck([0, 1, 2], 3) - 1 / 6) < 1e-12 && byLuck([0, 0, 0], 2) === 0);
  assert.equal(Math.max(...all), 13264);
  assert.equal(matched(new Array(10).fill(1), 5), 13264);
  assert.ok(Math.abs(13264 / fact(10) - 0.0036552) < 1e-6);
  const coins = sum(Array.from({ length: 6 }, (_, i) => choose(10, 5 + i) * 0.1 ** (5 + i) * 0.9 ** (5 - i)));
  assert.ok(Math.abs(coins - 0.0016349) < 1e-6);
  // T4: nine or ten of ten coins
  assert.equal((choose(10, 9) + 1) / 1024, 11 / 1024);
});

test("9. all the days at once: a weak likeness that counting names misses is found in the whole table, and where there is none it is not", () => {
  const r = rng(47), runs = 300;
  let named = 0, whole = 0, wrong = 0;
  for (let i = 0; i < runs; i++) {
    // ten people, ten days: each day has a size of its own, and is a little less surprising to whoever's it is, or not at all
    const days = Array.from({ length: 10 }, () => gauss(r) * 50), points = Array.from({ length: 10 }, () => gauss(r) * 3), table = (by: number) => days.map((d, a) => points.map((p, b) => d + p + gauss(r) * 4 - (a === b ? by : 0)));
    const own = table(4), none = table(0), picked = own.map((row) => row.indexOf(Math.min(...row)));
    if (picked.filter((p, a) => p === a).length >= 5) named++;
    if (together(own, 400, r) < 0.01) whole++;
    if (together(none, 400, r) < 0.05) wrong++;
  }
  assert.ok(whole > 0.6 * runs && named < 0.25 * runs, `${whole} by the table, ${named} by names, of ${runs}`);
  assert.ok(wrong / runs < 0.085, `${wrong / runs}`);
});

test("9. whose day it is: which change it was is the same number the live loop scores, and nothing of a point changes by being asked", () => {
  const rows = [...somebody(2004, 6 * 60 * HZ)].map((x) => x.slice()), one = new Live({ weights: net, rand: rng(1) });
  for (const x of rows.slice(0, 3 * 60 * HZ)) one.step(x);
  const saved = one.save(), live = [0, 0], n = [0, 0], still = new Live({ weights: net, rand: rng(1), saved, learns: false, onScore: (q, all, which) => { if (which && (q === "act" || q === "people")) (live[0] += which[0]), (live[1] += which[1]), n[0]++; } }), p = new Live({ weights: net, saved }).point, was = p.hash();
  const who = new Whose(net, [() => null, (z) => (p.ask(z), p.lean())]);
  for (const x of rows.slice(3 * 60 * HZ)) still.step(x), who.step(x);
  const of = (i: number) => who.changes[i * 5 + 2] + who.changes[i * 5 + 4];
  assert.ok(n[0] > 10 && who.changed[2] + who.changed[4] === n[0], `${n[0]} ${who.changed}`);
  assert.ok(Math.abs(of(0) - live[1]) < 1e-3 * live[1] && Math.abs(of(1) - live[0]) < 1e-3 * live[0], `${of(0)} ${live[1]} ${of(1)} ${live[0]}`);
  assert.ok(who.changed[0] > 5 && who.total(1, true) > of(1) && p.hash() === was);
});

test("9. what an echo did with somebody's body is not taken for their own day", () => {
  const day = [...somebody(2005, 4 * 60 * HZ)].map((x) => x.slice()), half = day.length / 2, rows = day.map((x, i) => { const r = x.slice(); if (i >= half) r[T.source] = SOURCE.echo; return r; });
  const ask = (of: Float32Array[], own: boolean) => { const w = new Whose(net, [() => null], own); for (const x of of) w.step(x); return w; };
  const own = ask(rows, true), first = ask(day.slice(0, half), true), all = ask(rows, false), whole = ask(day, false);
  // a record in which an echo took over halfway is read as the first half of it, and where the echo itself is asked about, as all of it
  assert.deepEqual([...own.asked], [...first.asked]);
  assert.ok(own.total(0) === first.total(0) && all.total(0) === whole.total(0) && all.asked[0] > 1.9 * own.asked[0], `${own.total(0)} ${first.total(0)} ${all.total(0)} ${whole.total(0)}`);
});

test("10. the echo stands and walks in the person's own shares, and each spell of it lasts longer by x / (1 - e^-x)", () => {
  const row = newTick(), s = newSight(), chi = new Float32Array(THINGS * CHI);
  for (let i = 0; i < 8; i++) row[T.free + i] = 10;
  s.goal.fill(-20), (s.goal[0] = 0), (s.jump = -20);
  for (const [off, stop] of [[0.2, 0.3], [1, 0.8]]) {
    // somebody who starts and stops by two rates a second: what they do a second from now is known exactly
    const x = off + stop, mu = Math.exp(-x), walks = off / x, start = walks * (1 - mu), halt = (1 - walks) * (1 - mu), pl = new Player(net, rng(7)), runs = [[0, 0], [0, 0]];
    let now = 0, len = 0, walked = 0;
    const N = 160000;
    // the network is asked how far a body comes in the second: what it would say of them, going at 1.65 m/s and standing
    const says = [0, 1.65].map((v) => { let lo = 0, hi = 1; for (let k = 0; k < 60; k++) { const p = new Float32Array(33), mid = (lo + hi) / 2; (p[0] = mid), (p[1] = 1 - mid), afterwards(p, v), p[0] < (v ? halt : 1 - start) ? (lo = mid) : (hi = mid); } return lo; });
    for (let i = 0; i < N; i++) {
      s.a.fill(-60), (s.a[0] = ln(says[now])), (s.a[1] = ln(1 - says[now])), (row[T.speed] = now * 1.65);
      const next = pl.decide(row, s, chi, null, noGoal()).pace ? 1 : 0;
      if (next !== now) runs[now][0]++, (runs[now][1] += len / 2), (len = 0), (now = next);
      len++, (walked += next);
    }
    const longer = x / (1 - mu);
    assert.ok(Math.abs(walked / N - walks) < 0.02, `${walked / N} ${walks}`);
    assert.ok(Math.abs(runs[0][1] / runs[0][0] / (longer / off) - 1) < 0.05 && Math.abs(runs[1][1] / runs[1][0] / (longer / stop) - 1) < 0.05, `${runs[0][1] / runs[0][0]} ${longer / off}`);
  }
});

test("10. from how far it comes in a second to what it does at the end of it: as counted on invented walkers, with the ways kept", () => {
  // label and a second on, in 100: standing, going at 1.65 m/s, running
  for (const [v, said, on, near] of [[0, [76.4, 23.3, 0.31], [73.5, 23.6, 2.95], 3], [1.65, [2.61, 96.16, 1.23], [19.5, 78.5, 2.05], 1], [4.2, [0.07, 13.49, 86.44], [6.9, 17.2, 75.9], 1]] as const) {
    const p = new Float32Array(33);
    (p[0] = said[0] / 100), (p[1] = (said[1] / 100) * 0.75), (p[5] = (said[1] / 100) * 0.25), (p[17] = said[2] / 100);
    afterwards(p, v);
    const got = [p[0], p[1] + p[5], p[17]].map((x) => 100 * x);
    assert.ok(got.every((x, i) => Math.abs(x - on[i]) < near), `${v}: ${got}`);
    assert.ok(Math.abs(sum([...p]) - 1) < 1e-5 && Math.abs(p[1] / p[5] - 3) < 1e-4);
  }
  // nothing is made out of nothing, and what is sure stays sure
  for (const v of [0, 0.4, 1.65, 4.2]) for (const k of [0, 1, 17]) { const p = new Float32Array(33); p[k] = 1; afterwards(p, v); assert.ok(p.every((x) => x >= 0 && x <= 1) && Math.abs(sum([...p]) - 1) < 1e-5, `${v} ${k}`); }
});

test("11. how far a correction can bend somebody: KL <= spread^2 / 8, and a path no further than its steps together", () => {
  const r = rng(51), kl = (p: number[], q: number[]) => sum(p.map((v, i) => (v ? v * ln(v / q[i]) : 0))), tv = (p: number[], q: number[]) => sum(p.map((v, i) => Math.abs(v - q[i]))) / 2;
  let close = 0;
  for (let i = 0; i < 4000; i++) {
    const n = i % 3 ? 33 : 2, f = Array.from({ length: n }, () => gauss(r) * 2), d = Array.from({ length: n }, () => (r() - 0.5) * 3), p = softmax(f), q = softmax(f.map((v, j) => v + d[j])), spread = Math.max(...d) - Math.min(...d);
    assert.ok(kl(p, q) <= spread ** 2 / 8 + 1e-12 && kl(q, p) <= spread ** 2 / 8 + 1e-12 && tv(p, q) <= spread / 4 + 1e-12 && tv(p, q) <= Math.sqrt(kl(p, q) / 2) + 1e-12);
    close = Math.max(close, kl(p, q) / (spread ** 2 / 8));
  }
  assert.ok(close > 0.5, "and it is not a loose bound");
  // the best answer to (1 - l) E[gain] - l KL(person | echo) is l person / (m - (1 - l) gain): no habit is ever dropped
  for (let i = 0; i < 200; i++) {
    const n = 8, p = softmax(Array.from({ length: n }, () => gauss(r) * 1.5)), gain = Array.from({ length: n }, () => gauss(r)), l = 0.06 + r() * 0.5, top = Math.max(...gain), spread = top - Math.min(...gain);
    let lo = (1 - l) * top, hi = lo + 10 + l;
    const at = (m: number) => p.map((v, j) => (l * v) / (m - (1 - l) * gain[j]));
    for (let j = 0; j < 200; j++) { const m = (lo + hi) / 2; sum(at(m)) > 1 ? (lo = m) : (hi = m); }
    const best = at(hi), worth = (q: number[]) => (1 - l) * dot(q, gain) - l * kl(p, q);
    assert.ok(Math.abs(sum(best) - 1) < 1e-6);
    for (let j = 0; j < 20; j++) { const q = softmax(best.map((v) => ln(v) + gauss(r) * 0.1)); assert.ok(worth(q) <= worth(best) + 1e-9); }
    best.forEach((v, j) => assert.ok(v >= p[j] / (1 + ((1 - l) * spread) / l) - 1e-9, "a floor under every habit"));
  }
  // a small world of 3 states and 2 acts, 5 steps: every path, both ways of playing
  for (let go = 0; go < 30; go++) {
    const S = 3, K = 2, P = Array.from({ length: S * K }, () => softmax([0, 1, 2].map(() => gauss(r) * 2))), pi = [0, 1, 2].map(() => softmax([gauss(r), gauss(r)])), rho = pi.map((p) => softmax(p.map((v) => ln(v) + gauss(r) * 0.3)));
    let apart = 0, steps = 0;
    const walk = (s: number, t: number, a: number, b: number): void => {
      if (t === 5) return void (apart += Math.abs(a - b) / 2);
      steps += b * tv(pi[s], rho[s]);
      for (let c = 0; c < K; c++) for (let q = 0; q < S; q++) walk(q, t + 1, a * pi[s][c] * P[s * K + c][q], b * rho[s][c] * P[s * K + c][q]);
    };
    walk(0, 0, 1, 1);
    assert.ok(apart <= steps + 1e-12 && steps > 0);
  }
});

test("12. written over D random waves the point is off by no more than sqrt(2 |h|^2 / D) in the mean square, at any moment", () => {
  const r = rng(61), l2 = 40, n = 40, W = 5, at = Array.from({ length: n }, () => some(r)), al = at.map(() => Float64Array.from({ length: W }, () => gauss(r) * 0.3)), h2 = size2(at, al, l2), D = 128;
  const asks = [...at.slice(0, 8), ...at.slice(0, 8).map((z) => near(z, r, 0.5)), ...Array.from({ length: 8 }, () => some(r))], truth = asks.map((z) => al[0].map((_, c) => sum(at.map((y, j) => k(y, z, l2) * al[j][c]))));
  const off = new Float64Array(asks.length), runs = 60;
  for (let go = 0; go < runs; go++) {
    const w = new Waves(D, l2, "math" + go), M = new Float64Array(D * W);
    at.forEach((z, j) => { const f = w.at(z); for (let a = 0; a < D; a++) for (let c = 0; c < W; c++) M[a * W + c] += f[a] * al[j][c]; });
    asks.forEach((z, i) => { const f = w.at(z); for (let c = 0; c < W; c++) { let s = 0; for (let a = 0; a < D; a++) s += f[a] * M[a * W + c]; off[i] += (s - truth[i][c]) ** 2 / runs; } });
  }
  off.forEach((v) => assert.ok(v < ((2 * h2) / D) * 1.1, `${v} ${(2 * h2) / D}`));
  assert.ok(sum(off) / off.length > (0.2 * h2) / D, "and the bound is of the right size");
});

// ── 14. the ways people differ ──────────────────────────────────────────────────
const K = 6, R = 10;
/** Ways to differ made up by the dice: K numbers to a question, R turns; with `days`, also how far anybody lies from themselves from day to day. */
function madeUp(seed: number, days = false): Ways {
  const d = rng(seed), f = (n: number, s: number) => Float32Array.from({ length: n }, () => gauss(d) * s);
  const four = (): Float32Array => {
    const spread = new Float32Array(4 * K * K);
    for (let q = 0; q < 4; q++) {
      const L = f(K * K, 0.4);
      for (let i = 0; i < K; i++) for (let j = 0; j <= i; j++) { let s = i === j ? 0.3 : 0; for (let a = 0; a < K; a++) s += L[i * K + a] * L[j * K + a]; spread[(q * K + i) * K + j] = spread[(q * K + j) * K + i] = s; }
    }
    return spread;
  };
  const spread = four();
  return new Ways(f(R * Z, 0.2), f(R, 0.3), f(4 * R * K, 1 / Math.sqrt(R)), f(OUT * R, 0.4), f(OUT * K, 0.1), spread, days ? four() : null);
}
/** D(z) from the text: for each leaning, what one step along each number of its own question's place does to it. */
function D(w: Ways, z: ArrayLike<number>): Float64Array[] {
  const h = Array.from({ length: R }, (_, i) => { let s = w.b[i]; for (let j = 0; j < Z; j++) s += w.q[i * Z + j] * z[j]; return Math.tanh(s); });
  return PARTS.flatMap((part, q) => Array.from({ length: PART[part].to - PART[part].from }, (_, n) => {
    const o = PART[part].from + n, row = new Float64Array(4 * K);
    for (let j = 0; j < K; j++) { row[q * K + j] = w.every[o * K + j]; for (let i = 0; i < R; i++) row[q * K + j] += w.M[o * R + i] * h[i] * w.who[(q * R + i) * K + j]; }
    return row;
  }));
}
/** S x for all four places at once: nothing between two questions. */
const S = (w: Ways, x: ArrayLike<number>) => Float64Array.from({ length: 4 * K }, (_, i) => { const q = Math.floor(i / K); let s = 0; for (let j = 0; j < K; j++) s += w.spread[i * K + j] * x[q * K + j]; return s; });
/** A x = y for a small positive A, row by row. */
function solved(A0: number[][], y0: number[]): number[] {
  const n = y0.length, M = A0.map((r, i) => [...r, y0[i]]);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let c = i; c <= n; c++) M[j][c] -= f * M[i][c]; }
  return M.map((r, i) => r[n] / r[i]);
}
const block = (P: ArrayLike<number>, q: number): number[][] => Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => P[(q * K + i) * K + j]));
const quad = (A0: number[][], x: number[]) => dot(x, A0.map((r) => dot(r, x)));
const H14: Hyper = { l2: 40, s2: 1, slow: 0.05, fast: 0.01, every: 0.002, act: 0.5, goal: 0.1, people: 1 };
const times = (rows: Float64Array[], e: ArrayLike<number>) => { const u = new Float64Array(4 * K); rows.forEach((r, o) => { if (e[o]) r.forEach((v, j) => (u[j] += e[o] * v)); }); return u; };

test("14. two halves, one point: the first step is a step of the kernel D S D' + k I, and no question learns from another", () => {
  const r = rng(71), w = madeUp(1), z0 = some(r), z1 = near(z0, r, 0.4), e = new Float32Array(OUT), p = new Point(H14, 512, w);
  for (const part of PARTS) {
    const { from, to } = PART[part], gain = part === "body" ? 1 : H14[part], one = new Point(H14, 512, w);
    e.fill(0);
    for (let c = from; c < to; c++) e[c] = gauss(r) * 0.3;
    one.ask(z0), one.push(z0, e, part, 1, null);
    const ways = D(w, z1).map((row) => LOOK[part] * dot(row, S(w, times(D(w, z0), e)))), free = gain * ((H14.slow + H14.fast) * k(z0, z1, H14.l2) + 1.5 * H14.every);
    one.ask(z1);
    const g = one.lean();
    for (let o = 0; o < OUT; o++) assert.ok(o >= from && o < to ? Math.abs(g[o] - ways[o] - free * e[o]) < 1e-6 : g[o] === 0, `${part} ${o}: ${g[o]} ${ways[o] + free * e[o]}`);
    p.ask(z0), p.push(z0, e, part);
  }
  // |point|^2 = |h|^2 / free + sum over the questions of c' S^-1 c
  let far = 0, h2 = 0;
  for (let q = 0; q < 4; q++) { const c = [...p.place!.c.subarray(q * K, (q + 1) * K)]; far += dot(c, solved(block(w.spread, q), c)); }
  const both = (p as unknown as { both: Float32Array }).both;
  h2 = dot(both.subarray(0, OUT), both.subarray(0, OUT));
  assert.ok(p.n === 1 && Math.abs(p.size() - Math.sqrt(h2 / LOOK.free + far)) < 1e-4 * p.size(), `${p.size()} ${Math.sqrt(h2 / LOOK.free + far)}`);
});

test("14. the push on a place is P times the downhill slope of the same losses, number by number", () => {
  const r = rng(72), w = madeUp(2), e = new Float32Array(OUT), g32 = new Float32Array(OUT);
  let checked = 0;
  for (const m of moments(2003, 2400, 400)) {
    const pl = new Place(w), rows = D(w, m.sight.zn), { t, cur } = happened(m, r), loss = losses(m, t, cur);
    pl.c.set(somewhere(w, () => gauss(r) * 0.5));
    pl.ask(m.sight.zn), g32.fill(0), pl.lean(0, OUT, g32);
    rows.forEach((row, o) => assert.ok(Math.abs(dot(row, pl.c) - g32[o]) < 1e-5));
    const now = guess(m.sight, m.chi, g32, newGuess());
    PARTS.forEach((part, q) => {
      if (!teach(part, m, now, t, cur, e)) return;
      const c = Float64Array.from(pl.c), at = (d: ArrayLike<number>) => loss[part](Float64Array.from(rows, (row) => dot(row, d))), was = pl.c.slice();
      pl.push(part, e, null, 0.1);
      const moved = [...pl.c].map((v, j) => (v - was[j]) / 0.1), slope = c.map((_, j) => { const d = c.slice(); d[j] += 1e-4; const up = at(d); d[j] -= 2e-4; return (at(d) - up) / 2e-4; }), want = S(w, slope);
      for (let j = 0; j < 4 * K; j++) assert.ok(Math.abs(moved[j] - (j >= q * K && j < (q + 1) * K ? want[j] : 0)) < 3e-5 * Math.max(1, Math.abs(want[j])), `${part} ${j}: ${moved[j]} ${want[j]}`), checked++;
      pl.c.set(was);
    });
  }
  assert.ok(checked > 400, `${checked}`);
});

test("14. what a draw of its own would have taught is, on average, how curved the loss is there; of an act, a little more; and where a question is seldom asked, every answer by its chance is it exactly", () => {
  const r = rng(73), e = new Float32Array(OUT), dream = newDream(), N = 16000;
  dream.rand = rng(74);
  let worst = 0, acts = 0, exact = 0, said = 0;
  for (const m of moments(2003, 2400, 800).concat(moments(2002, 2400, 1200))) {
    const q = answers(m), g32 = Float32Array.from({ length: OUT }, () => gauss(r) * 0.3), now = guess(m.sight, m.chi, g32, newGuess()), { t, cur } = happened(m, r), v = Float64Array.from({ length: OUT }, () => gauss(r));
    // v' H v of one softmax: its weight times the spread of v . row under the guess, the weights inside it
    const curved = (i: number, y: number, c: number) => { const x = q[i].rows.map((d) => dot(v, d)), p = softmax(q[i].general.map((s, j) => s + dot(g32, q[i].rows[j]) + (j === c ? ln(SAME_W) : 0))), m1 = dot(p, x); return (c === y ? SAME_W : 1) * (dot(p, x.map((a) => a * a)) - m1 * m1); };
    for (const part of PARTS) {
      if (!teach(part, m, now, t, cur, e)) continue;
      const { from, to } = PART[part];
      let want = 0, most = 1;
      if (part === "body") want = curved(0, t.a, cur.a) + now.jump * (1 - now.jump) * v[AT.jump] ** 2 + curved(2, t.b, cur.b) + curved(3, t.look, cur.look);
      else if (part === "goal") want = curved(5, t.goal, -1);
      else if (part === "people") want = sum(E_N.map((_, i) => (t.e[i] < 0 ? 0 : curved(6 + i, t.e[i], -1))));
      else {
        // one tick of the point process: what each thing that could have happened would have taught, squared, by its chance
        const x = q[4].rows.map((d) => dot(v, d)), l = q[4].general.map((s, j) => Math.exp(s + dot(g32, q[4].rows[j]))), all = sum(l), u = DT * all, m1 = dot(l, x) / all, none = Math.exp(-u);
        want = none * (u * m1) ** 2 + x.reduce((s, a, j) => s + ((1 - none) * l[j]) / all * (a - m1 + (u * m1 * none) / (1 - none)) ** 2, 0);
        // and the draw stands for a little too much: at most u / (1 - e^-u) times, to the third order
        (most = u / (1 - none - u ** 3 / 12)), acts++;
        const sum2 = DT * dot(l, x.map((a) => a * a));
        assert.ok(sum2 >= want * (1 - 1e-9) && sum2 <= want * most * (1 + 1e-9), `${sum2} ${want} ${most}`);
      }
      if (want < 1e-9) continue;
      let got = 0;
      if (part === "goal" || part === "people") {
        teach(part, m, now, t, cur, e, dream);
        for (let o = 0; o < dream.out.length; o += OUT) got += dot(dream.out.subarray(o + from, o + to), v.subarray(from, to)) ** 2;
        assert.ok(Math.abs(got / want - 1) < 1e-3, `${part}: ${got} ${want}`), exact++;
        continue;
      }
      let squares = 0;
      for (let i = 0; i < N; i++) { teach(part, m, now, t, cur, e, dream); const one = dot(dream.out.subarray(from, to), v.subarray(from, to)) ** 2; (got += one / N), (squares += (one * one) / N); }
      // where one answer is nearly sure the others come so seldom that even this many draws say little: no more is asked than they can say
      const unsure = (4 * Math.sqrt((squares - got * got) / N)) / want;
      worst = Math.max(worst, got / want / most - 1 - unsure, 1 - got / want - unsure), (said += unsure < 0.2 ? 1 : 0);
    }
  }
  assert.ok(worst < 0.02 && said > 5 && acts > 0 && exact > 8, `off by ${worst}; ${said} ${acts} ${exact}`);
});

test("14. why a draw and not what came: somebody who always does the likeliest thing would stay unknown, and whoever keeps surprising would pass for known", () => {
  const w = madeUp(5), r = rng(75), z = some(r), known = (p: number, real: boolean) => {
    const pl = new Place(w), e = new Float32Array(OUT), d = rng(1), at = AT.e + E_AT[3];
    for (let i = 0; i < 400; i++) { pl.ask(z); const y = real ? 0 : d() < p ? 0 : 1; (e[at] = (y ? 0 : 1) - p), (e[at + 1] = p - (y ? 0 : 1)), pl.push("people", new Float32Array(OUT), e, 0.02); }
    return pl.known();
  };
  // one way of two, held at 0.9 and always taken: (1 - p)^2 a look where the curvature has p (1 - p); held at 0.1 and always taken, the other way about
  assert.ok(known(0.9, true) < 0.5 * known(0.9, false) && known(0.1, true) > 1.15 * known(0.1, false), `${[known(0.9, true), known(0.9, false), known(0.1, true), known(0.1, false)]}`);
});

test("14. look by look it is the whole of Bayes' rule: the same place, and as sure, as from all the looks at once", () => {
  const r = rng(76), w = madeUp(3), pl = new Place(w), q = 2, { from, to } = PART.goal, tau = 0.4, G = block(w.spread, q).map((_, i, A0) => solved(A0, A0.map((_, j) => (i === j ? 1 : 0)))), b = new Array(K).fill(0), one = new Float32Array(OUT), e = new Float32Array(OUT), g = new Float32Array(OUT), truth = somewhere(w, () => gauss(r));
  for (let t = 0; t < 400; t++) {
    const z = some(r), o = from + Math.floor(r() * (to - from)), u = [...D(w, z)[o].subarray(q * K, (q + 1) * K)], y = dot(u, truth.subarray(q * K, (q + 1) * K)) + gauss(r) / Math.sqrt(tau);
    for (let i = 0; i < K; i++) { b[i] += tau * y * u[i]; for (let j = 0; j < K; j++) G[i][j] += tau * u[i] * u[j]; }
    pl.ask(z), g.fill(0), pl.lean(from, to, g), one.fill(0), e.fill(0), (one[o] = 1), (e[o] = y - g[o]);
    pl.push("goal", e, one, tau);
  }
  const c = solved(G, b), P = block(pl.P, q);
  c.forEach((v, i) => assert.ok(Math.abs(v - pl.c[q * K + i]) < 2e-5 * Math.max(1, Math.abs(v)), `${v} ${pl.c[q * K + i]}`));
  // P (S^-1 + tau sum u u') = 1
  for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) assert.ok(Math.abs(dot(P[i], G.map((row) => row[j])) - (i === j ? 1 : 0)) < 1e-6);
});

test("14. somebody drawn from how people lie is found, and the place is as sure as it is right", () => {
  const r = rng(77), w = madeUp(4), people = 160, q = 3, n = E_N[0], at = AT.e, e = new Float32Array(OUT), d = new Float32Array(OUT);
  const wait = [30, 400], off = [0, 0], far = [0, 0], known = [0, 0];
  for (let i = 0; i < people; i++) {
    const pl = new Place(w), truth = new Place(w), g = new Float32Array(OUT);
    truth.c.set(somewhere(w, () => gauss(r)));
    const say = (x: Place) => (g.fill(0), x.lean(at, at + n, g), softmax([...g.subarray(at, at + n)])), draw = (p: number[]) => { let u = r(), y = 0; while ((u -= p[y]) > 0 && y < n - 1) y++; return y; };
    for (let t = 1; t <= wait[1]; t++) {
      const z = some(r);
      pl.ask(z), truth.ask(z);
      const p = say(pl), y = draw(say(truth)), y2 = draw(p);
      for (let c = 0; c < n; c++) (e[at + c] = (c === y ? 1 : 0) - p[c]), (d[at + c] = (c === y2 ? 1 : 0) - p[c]);
      pl.push("people", e, d, 1);
      const k1 = wait.indexOf(t);
      if (k1 < 0) continue;
      const miss = Array.from({ length: K }, (_, j) => pl.c[q * K + j] - truth.c[q * K + j]), c = [...pl.c.subarray(q * K)];
      (off[k1] += dot(miss, solved(block(pl.P, q), miss)) / people / K), (far[k1] += dot(c, solved(block(w.spread, q), c)) / people), (known[k1] += pl.known() / people);
    }
  }
  // (c - c*)' P^-1 (c - c*) is K on average where P is right; and a place lies as far out as there is evidence for it: E c' S^-1 c = tr(1 - P S^-1)
  for (const i of [0, 1]) assert.ok(off[i] > 0.8 && off[i] < 1.3 && Math.abs(far[i] / known[i] - 1) < 0.2, `after ${wait[i]}: ${off[i].toFixed(2)}, ${far[i].toFixed(2)} out, ${known[i].toFixed(2)} known`);
  assert.ok(known[0] < 0.75 * known[1]);
});

test("14. time never makes it surer than at first; two half days are one; an hour of looks and it is still a spread; another network finds it again and no surer", () => {
  const r = rng(78), w = madeUp(6), p = new Point(H14, 512, w), e = new Float32Array(OUT), d = new Float32Array(OUT), x = Array.from({ length: K }, () => gauss(r));
  for (let t = 0; t < 36000; t++) {
    const part = PARTS[t % 4], z = some(r);
    p.place!.ask(z), e.fill(0), d.fill(0);
    for (let c = PART[part].from; c < PART[part].to; c++) (e[c] = gauss(r) * 0.05), (d[c] = gauss(r) * 0.2);
    p.place!.push(part, e, d, 0.1);
  }
  const pl = p.place!, below = () => [0, 1, 2, 3].every((q) => { const a = quad(block(pl.P, q), x); return a > 0 && a <= quad(block(w.spread, q), x) * (1 + 1e-9); });
  for (let q = 0; q < 4; q++) for (let i = 0; i < K; i++) for (let j = 0; j < i; j++) assert.equal(pl.P[(q * K + i) * K + j], pl.P[(q * K + j) * K + i]);
  assert.ok(below());
  const known = pl.known(), twice = new Point(H14, 512, w);
  twice.place!.P.set(pl.P), p.leave(), twice.leave(43200), twice.leave(43200);
  assert.ok(Math.abs(pl.known() / known - (1 - LOOK.day)) < 1e-9 && Math.abs(twice.place!.known() / known - (1 - LOOK.day)) < 1e-9 && below());
  p.leave(86400 * 400), pl.fade(0.5);
  assert.ok(below() && pl.known() < 1e-3 * known);

  // somebody who was looked at a little, read again: by the same network, and by one whose ways are the same turned about
  const q2 = madeUp(7), one = new Point(H14, 512, q2);
  for (let t = 0; t < 3000; t++) { const z = some(r), part = PARTS[t % 4]; one.ask(z), e.fill(0), d.fill(0); for (let c = PART[part].from; c < PART[part].to; c++) (e[c] = gauss(r) * 0.1), (d[c] = gauss(r) * 0.06); one.push(z, e, part, 0.1, d); }
  const sure = one.place!.known(), saved = one.save("x"), turn = q2.spread.map((v) => v * 4), other = new Ways(q2.q, q2.b, q2.who.map((v) => v / 2), q2.M, q2.every.map((v) => v / 2), turn);
  for (const [ways, f] of [[q2, 1], [other, 2]] as const) {
    const again = Point.of(saved, H14, 512, ways, false), miss = [...again.place!.c].map((v, j) => v / f - one.place!.c[j]), size = Math.sqrt(dot(one.place!.c, one.place!.c));
    assert.ok(again.place!.known() <= sure * 1.0001 && again.place!.known() > 0.5 * sure, `${sure} was known, ${again.place!.known()} after`);
    assert.ok(Math.sqrt(dot(miss, miss)) < 0.15 * size, `${Math.sqrt(dot(miss, miss))} of ${size}`);
  }
});

test("14. who they are and how they are today: day after day it is the whole of Bayes' rule for all the days at once", () => {
  const r = rng(81), w = madeUp(9, true), pl = new Place(w), q = 1, { from, to } = PART.act, tau = 0.5, DAYS = 3, N = K * (1 + DAYS), one = new Float32Array(OUT), e = new Float32Array(OUT), g = new Float32Array(OUT);
  const inverse = (a: number[][]) => a.map((_, i) => solved(a, a.map((__, j) => (i === j ? 1 : 0))));
  // the sum told at once: s, and what each day brought, N numbers that know nothing of one another before anything is seen
  const G = Array.from({ length: N }, () => new Array(N).fill(0) as number[]), b = new Array(N).fill(0) as number[], Si = inverse(block(w.spread, q)), Ei = inverse(block(w.day!, q));
  for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) { G[i][j] = Si[i][j]; for (let d = 1; d <= DAYS; d++) G[d * K + i][d * K + j] = Ei[i][j]; }
  const same = (a: ArrayLike<number>, want: number[], what: string) => want.forEach((v, i) => assert.ok(Math.abs(v - a[q * K + i]) < 2e-5 * Math.max(1, Math.abs(v)), `${what}: ${v} ${a[q * K + i]}`));
  for (let d = 1; d <= DAYS; d++) {
    for (let t = 0; t < 12; t++) {
      const z = some(r), o = from + Math.floor(r() * (to - from)), u = [...D(w, z)[o].subarray(q * K, (q + 1) * K)], y = gauss(r) * 2, at = [0, d * K];
      for (const i0 of at) for (let i = 0; i < K; i++) { b[i0 + i] += tau * y * u[i]; for (const j0 of at) for (let j = 0; j < K; j++) G[i0 + i][j0 + j] += tau * u[i] * u[j]; }
      pl.ask(z), g.fill(0), pl.lean(from, to, g), one.fill(0), e.fill(0), (one[o] = 1), (e[o] = y - g[o]);
      pl.push("act", e, one, tau);
    }
    // today's place is the sum of the two, and as unsure as their sum is
    const x = solved(G, b), V = inverse(G);
    same(pl.c, x.slice(0, K).map((v, i) => v + x[d * K + i]), `day ${d}, today`);
    for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) assert.ok(Math.abs(pl.P[(q * K + i) * K + j] - (V[i][j] + V[i][d * K + j] + V[d * K + i][j] + V[d * K + i][d * K + j])) < 1e-6);
    pl.anotherDay();
    same(pl.s!, x.slice(0, K), `day ${d}, who`);
    for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) assert.ok(Math.abs(pl.Ps![(q * K + i) * K + j] - V[i][j]) < 1e-6 && Math.abs(pl.P[(q * K + i) * K + j] - V[i][j] - w.day![(q * K + i) * K + j]) < 1e-6);
  }
});

test("14. a night is another day and an hour is not; a day on which nothing is seen changes nothing; the first day's evidence is part them and part the day; never less known than at first", () => {
  const r = rng(82), w = madeUp(10, true), p = new Point(H14, 512, w), pl = p.place!, e = new Float32Array(OUT), d = new Float32Array(OUT), x = Array.from({ length: K }, () => gauss(r));
  const play = (n: number) => { for (let t = 0; t < n; t++) { const part = PARTS[t % 4], z = some(r); p.ask(z), e.fill(0), d.fill(0); for (let c = PART[part].from; c < PART[part].to; c++) (e[c] = gauss(r) * 0.05), (d[c] = gauss(r) * 0.2); p.push(z, e, part, 0.1, d); } };
  const below = () => [0, 1, 2, 3].every((q) => { const at = quad(block(pl.P, q), x), as = quad(block(pl.Ps!, q), x); return as > 0 && at > 0 && as <= quad(block(w.spread, q), x) * (1 + 1e-9) && at <= quad(block(w.first, q), x) * (1 + 1e-9); });
  play(800);
  const on = pl.known(), one = pl.apart()!;
  assert.ok(Math.abs(one.who + one.today - on) < 1e-6 * on && one.who > 1 && one.today > 1, `${one.who} + ${one.today} = ${on}`);
  const was = pl.save();
  p.leave(3600);
  assert.deepEqual(pl.save(), was);
  p.leave();
  const after = pl.apart()!;
  assert.ok(Math.abs(after.who - one.who) < 1e-6 * one.who && after.today < 1e-6 && below(), `${after.who} ${one.who} ${after.today}`);
  // what is known of them in the morning is less than was known of how they were the night before
  assert.ok(pl.known() < on);
  p.leave();
  [...pl.s!].forEach((v, i) => assert.ok(Math.abs(v - pl.c[i]) < 1e-6));
  assert.ok(Math.abs(pl.apart()!.who - after.who) < 1e-5 * after.who);
  let who = after.who;
  for (let i = 0; i < 6; i++) { play(400), p.leave(); const now = pl.apart()!.who; assert.ok(now > who && below()), (who = now); }
  pl.fade(0.7);
  assert.ok(below() && pl.apart()!.who < who);
});

test("14. somebody drawn from how people lie, on days drawn from how days lie: who they are is found, as surely as it is right, and the next day is foretold better than by the last", () => {
  const r = rng(83), w = madeUp(11, true), people = 120, DAYS = 5, q = 3, n = E_N[0], at = AT.e, e = new Float32Array(OUT), d = new Float32Array(OUT), g = new Float32Array(OUT);
  const E0 = [0, 1, 2, 3].map((i) => block(w.day!, i)), chol = (A0: number[][]) => { const L = A0.map(() => new Array(K).fill(0) as number[]); for (let i = 0; i < K; i++) for (let j = 0; j <= i; j++) { let s = A0[i][j]; for (let m = 0; m < j; m++) s -= L[i][m] * L[j][m]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; } return L; }, Le = chol(E0[q]);
  let off = 0, ours = 0, last = 0, nobody = 0;
  for (let i = 0; i < people; i++) {
    const pl = new Place(w), them = somewhere(w, () => gauss(r)), truth = new Place(w), say = (x: Place) => (g.fill(0), x.lean(at, at + n, g), softmax([...g.subarray(at, at + n)]));
    let before: Float32Array | null = null;
    for (let day = 0; day < DAYS; day++) {
      const x = Array.from({ length: K }, () => gauss(r));
      truth.c.set(them);
      for (let a = 0; a < K; a++) for (let b = 0; b <= a; b++) truth.c[q * K + a] += Le[a][b] * x[b];
      for (let t = 0; t < 60; t++) {
        const z = some(r);
        pl.ask(z), truth.ask(z);
        const p = say(pl), right = say(truth);
        let u = r(), y = 0;
        while ((u -= right[y]) > 0 && y < n - 1) y++;
        if (day === DAYS - 1) {
          // asked of the point as the other days left it: nothing is learned any more
          const old = new Place(w);
          old.c.set(before!), old.ask(z);
          (ours -= ln(p[y])), (last -= ln(say(old)[y])), (nobody += ln(n));
          continue;
        }
        let k1 = 0, v = r();
        while ((v -= p[k1]) > 0 && k1 < n - 1) k1++;
        for (let c = 0; c < n; c++) (e[at + c] = (c === y ? 1 : 0) - p[c]), (d[at + c] = (c === k1 ? 1 : 0) - p[c]);
        pl.push("people", e, d, 1);
      }
      if (day === DAYS - 1) break;
      before = pl.c.slice(), pl.anotherDay();
    }
    const miss = Array.from({ length: K }, (_, j) => pl.s![q * K + j] - them[q * K + j]);
    off += dot(miss, solved(block(pl.Ps!, q), miss)) / people / K;
  }
  assert.ok(off > 0.8 && off < 1.35, `${off}`);
  assert.ok(ours < 0.97 * last && ours < nobody, `who they are ${ours}, how they were the day before ${last}, nobody ${nobody}`);
});

for (const days of [false, true]) test(`14. the same record gives the same point where the network knows how people differ, the dice and all${days ? "; and how a day differs from another" : ""}`, () => {
  const w = madeUp(8, days), mat = (shape: number[], a: Float32Array) => ({ shape, data: encodeF32(a) });
  const knows = new Net({ ...net.weights, mats: { ...net.weights.mats, "ways.q.weight": mat([R, Z], w.q), "ways.q.bias": mat([R], w.b), "ways.who.weight": mat([4, R, K], w.who), "ways.out.weight": mat([OUT, R], w.M), "ways.every.weight": mat([OUT, K], w.every), "ways.spread": mat([4, K, K], w.spread), ...(days ? { "ways.day": mat([4, K, K], w.day!) } : {}) } });
  const rows = [...somebody(2005, 2 * 60 * HZ)].map((r) => r.slice()), go = (seed: number) => { const live = new Live({ weights: knows, rand: rng(seed) }); for (const r of rows) live.step(r); return live; };
  const a = go(1), b = go(2);
  assert.ok(a.point.place!.known() > 0.5 && a.point.place!.c.some((v) => Math.abs(v) > 0.01));
  assert.equal(a.point.hash(), b.point.hash());
  // today's fast half is not kept, so it has to be over; the place is, in the middle of a day and after it
  for (const away of [3600, 86400]) {
    a.point.leave(away);
    const c = new Live({ weights: knows, saved: a.save() });
    assert.equal(c.point.hash(), a.point.hash());
    assert.equal(!!c.report().apart, false);
    c.settle();
    assert.ok(days ? c.report().apart!.who > 0.1 : c.report().apart === null);
  }
});
