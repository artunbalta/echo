/**
 * The copy that may leave the device (docs/MATH.md, 12): how many random waves the half without an end needs, against the
 * bound 1.5 |h|^2 / D; what the fitted copy of src/compile.ts keeps, on average and at its worst moment; and what somebody
 * who holds nothing but the copy can tell about the moments behind it. The place along the ways people differ goes into a
 * copy as it is: so it is left out of the first and of the last, where it would hide what the waves do.
 *
 *   node --import tsx scripts/math/copy.ts [--records <folder> --weights <file>] [--people 6]
 */
import { Copy, LOOK, OUT, Waves, Z, apartAt, compile, gauss, guess, newGuess, rng, type Guess, type Probe } from "../../src/index";
import { PEOPLE, W, day, keep, liveWith, mean, moments, netWith, pct, round, share } from "./common";

const SIZES = [128, 512, 2048, 8192], l2 = W.hyper.l2;
const clone = (g: Guess): Guess => structuredClone(g);
/** How often a number from `a` is above one from `b`: 1/2 says nothing can be told. */
const above = (a: number[], b: number[]): number => { let s = 0; for (const x of a) for (const y of b) s += x > y ? 1 : x === y ? 0.5 : 0; return s / (a.length * b.length); };

const found = await share(import.meta.url, () => PEOPLE.map((seed, i) => ({ seed, other: PEOPLE[(i + 1) % PEOPLE.length] })), ({ seed, other }) => {
  const net = netWith(), live = liveWith();
  for (const r of day(seed, 0)) live.step(r);
  const p = live.point, n = p.n, both = (p as unknown as { both: Float32Array }).both, every = (p as unknown as { everyBoth: Float32Array }).everyBoth;
  const fresh: Probe[] = moments(net, seed, 1, 7, 1000), full = fresh.map((m) => (p.ask(m.sight.zn), clone(guess(m.sight, m.chi, p.lean(), newGuess())))), q = newGuess();
  const size2 = (p.size() ** 2 - (p.place?.far() ?? 0)) * (p.place ? W.hyper.look?.free ?? LOOK.free : 1), person = mean(fresh.map((m, i) => apartAt(full[i], guess(m.sight, m.chi, null, q), m.sight)));

  // the point's own sum, written over D waves: nothing fitted
  const waves = SIZES.map((D) => {
    const w = new Waves(D, l2, "copy" + seed), M = new Float64Array(D * OUT), g = new Float32Array(OUT), off: number[] = [], kl: number[] = [];
    for (let j = 0; j < n; j++) { const f = w.at(p.z, j * Z); for (let a = 0; a < D; a++) for (let c = 0; c < OUT; c++) M[a * OUT + c] += f[a] * both[j * OUT + c]; }
    fresh.forEach((m, i) => {
      if (i % (D > 4000 ? 5 : 1)) return;
      const f = w.at(m.sight.zn), s = Float64Array.from(every);
      for (let a = 0; a < D; a++) for (let c = 0, o = a * OUT; c < OUT; c++) s[c] += f[a] * M[o + c];
      p.ask(m.sight.zn);
      const own = Float32Array.from(p.own()), t = p.lean();
      let e = 0;
      for (let c = 0; c < OUT; c++) (e += (s[c] - own[c]) ** 2), (g[c] = t[c] + s[c] - own[c]);
      off.push(e), kl.push(apartAt(full[i], guess(m.sight, m.chi, g, q), m.sight));
    });
    return { D, ofBound: round((mean(off) * D) / (1.5 * size2), 3), klMean: round(mean(kl)), klMost: round(Math.max(...kl)) };
  });

  // the fitted one
  const copy = new Copy(compile(p, net, moments(net, seed, 0, 20, 400)), net), kls = fresh.map((m, i) => apartAt(full[i], guess(m.sight, m.chi, copy.lean(m.sight.zn), q), m.sight));
  const fitted = { rank: copy.c.rank, klMean: round(mean(kls)), kl95: round(pct(kls, 0.95)), klMost: round(Math.max(...kls)), overTheLine: round(kls.filter((v) => v > 0.01).length / kls.length, 3) };

  // whoever holds the copy and nothing else: how strongly its table leans at a moment is all there is to go by
  const leaning = (c: Copy) => {
    const table = new Copy({ ...c.c, place: undefined }, net), flat = Float32Array.from(table.lean(new Float32Array(Z).fill(1e6)));
    return (z: Float32Array) => { const g = table.lean(z); let s = 0; for (let c = 0; c < OUT; c++) s += (g[c] - flat[c]) ** 2; return Math.sqrt(s); };
  };
  const leans = leaning(copy), of = (s: number, d: number) => moments(net, s, d, 37, 200).map((m) => leans(m.sight.zn));
  const mine = of(seed, 0), later = of(seed, 1), theirs = of(other, 0), held = Array.from({ length: n }, (_, j) => leans(p.z.subarray(j * Z, (j + 1) * Z)));
  // from anywhere at all, climb to where it leans most: is that a kind of moment this person had? And where somebody else's copy leans most?
  const climbs = 30, tops = (leans: (z: Float32Array) => number) => {
    const r = rng(9 + seed);
    let met = 0;
    for (let t = 0; t < climbs; t++) {
      let z: Float32Array = Float32Array.from({ length: Z }, () => gauss(r) * 0.7), v = leans(z), step = 1.5;
      while (step > 0.02) { const y = z.map((x) => x + (gauss(r) * step) / 4) as Float32Array, u = leans(y); if (u > v) (z = y), (v = u); else step *= 0.985; }
      p.ask(z);
      if (p.near >= 0 && p.k[p.near] > 0.5) met++;
    }
    return met / climbs;
  };
  const own = tops(leans), elsewhere = liveWith();
  for (const x of day(other, 0)) elsewhere.step(x);
  const others = tops(leaning(new Copy(compile(elsewhere.point, net, moments(net, other, 0, 20, 400)), net)));
  return { held: n, size2, person, waves, fitted, leak: { dayOneNotTwo: above(mine, later), mineNotTheirs: above(mine, theirs), heldNotTheirs: above(held, theirs), topsAtAHeldMoment: own, topsOfAnothersCopy: others } };
});
const all = {
  held: round(mean(found.map((f) => f.held)), 0), size2: round(mean(found.map((f) => f.size2)), 1), fromPeopleInGeneral: round(mean(found.map((f) => f.person)), 4),
  waves: SIZES.map((D, i) => ({ D, ofBound: round(mean(found.map((f) => f.waves[i].ofBound)), 3), klMean: round(mean(found.map((f) => f.waves[i].klMean))), klMost: Math.max(...found.map((f) => f.waves[i].klMost)) })),
  fitted: { rank: round(mean(found.map((f) => f.fitted.rank)), 1), klMean: round(mean(found.map((f) => f.fitted.klMean))), kl95: round(mean(found.map((f) => f.fitted.kl95))), klMost: Math.max(...found.map((f) => f.fitted.klMost)), overTheLine: round(mean(found.map((f) => f.fitted.overTheLine)), 3) },
  leak: Object.fromEntries((["dayOneNotTwo", "mineNotTheirs", "heldNotTheirs", "topsAtAHeldMoment", "topsOfAnothersCopy"] as const).map((k) => [k, round(mean(found.map((f) => f.leak[k])), 3)])),
};
console.log(`held ${all.held}, |h|^2 ${all.size2}, ${all.fromPeopleInGeneral} nats from people in general`);
for (const w of all.waves) console.log(`  ${String(w.D).padStart(5)} waves: mean square error ${(100 * w.ofBound).toFixed(0)} % of the bound, KL ${w.klMean} on average, ${w.klMost} at most`);
console.log(`  fitted, rank ${all.fitted.rank}: KL ${all.fitted.klMean} on average, ${all.fitted.kl95} at the 95th of a hundred, ${all.fitted.klMost} at most; above 0.01 in ${(100 * all.fitted.overTheLine).toFixed(1)} % of moments`);
console.log("  what the copy tells:", JSON.stringify(all.leak));
keep("copy", all);
