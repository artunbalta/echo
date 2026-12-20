/**
 * The eye given the way (docs/MATH.md, 10.) The network is asked about the body and the eye apart. An echo draws the way
 * first and then the eye with log P(b | a) = log P(b) - 1.2 |the eye off the way| + const (src/heads.ts, EYE_OFF). How much
 * better does that foretell where walkers' eyes went, knowing which way they went? And what does it do to how often the eye
 * turns at all, which the network had right? The second way divides by what the factor is on average over the ways they might
 * have gone, so that the eye's own shares are very nearly kept.
 *
 *   node --import tsx scripts/math/eye.ts --records <folder> [--people 12] [--skip 24]
 */
import { A, B, CHI, EYE_OFF, HZ, Labels, T, THINGS, TICK, WAITING, afterwards, describe, guess, newEnc, newGuess, newSight, wayOf, yawOf } from "../../src/index";
import { PEOPLE, day, keep, netWith, round, share } from "./common";

const BETAS = [0, 0.4, 0.8, EYE_OFF, 1.6, 2, 2.5, 3], wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), PITCHES = 5;
/** moments, the share of turning, how far off the way they really looked; then at each rate, twice over, as it is and with the shares kept: nats; how far the eye's shares move (total variation); the share of turning in them; how far off the way that they went it expects them to look, radians. */
const sums = await share<number, number[]>(import.meta.url, () => PEOPLE, (seed) => {
  const net = netWith(), ring = Array.from({ length: WAITING }, () => ({ row: new Float32Array(TICK), enc: newEnc(), sight: newSight(), chi: new Float32Array(THINGS * CHI), on: false })), q = newGuess(), n = BETAS.length, out = new Array<number>(3 + 8 * n).fill(0);
  let i = 0;
  const labels = new Labels({
    soon: (at, t) => {
      const m = ring[at];
      if (!m.on || t.a <= 0 || m.row[T.act] > 0 || m.row[T.seated] > 0 || m.row[T.talking] > 0) return;
      guess(m.sight, m.chi, null, q);
      const p = q.a.slice();
      afterwards(p, m.row[T.speed]);
      let moves = 0;
      for (let a = 1; a < A; a++) moves += p[a];
      const off = (a: number, b: number) => Math.abs(wrap(m.row[T.yawRel] + yawOf(b) - wayOf(a)));
      let turns = 0;
      for (let b = 0; b < B; b++) if (Math.floor(b / PITCHES) !== 4) turns += q.b[b];
      out[0]++, (out[1] += turns), (out[2] += off(t.a, t.b));
      BETAS.forEach((beta, k) => {
        const on = new Float64Array(B), as = new Float64Array(B), even = new Float64Array(B);
        for (let a = 1; a < A; a++) for (let b = 0; b < B; b++) on[b] += (p[a] / moves) * Math.exp(-beta * off(a, b));
        let far = 0, fark = 0;
        for (let a = 1; a < A; a++) {
          let z = 0, zk = 0;
          for (let b = 0; b < B; b++) { const f = q.b[b] * Math.exp(-beta * off(a, b)); (z += f), (zk += f / on[b]); }
          for (let b = 0; b < B; b++) { const f = (p[a] / moves) * q.b[b] * Math.exp(-beta * off(a, b)); (as[b] += f / z), (even[b] += f / on[b] / zk); }
          if (a === t.a) {
            const f = q.b[t.b] * Math.exp(-beta * off(a, t.b));
            (out[3 + k] -= Math.log(f / z)), (out[3 + n + k] -= Math.log(f / on[t.b] / zk));
            for (let b = 0; b < B; b++) { const g = q.b[b] * Math.exp(-beta * off(a, b)); (far += (g / z) * off(a, b)), (fark += (g / on[b] / zk) * off(a, b)); }
          }
        }
        let tv = 0, tvk = 0, turn = 0, turnk = 0;
        for (let b = 0; b < B; b++) { (tv += Math.abs(as[b] - q.b[b]) / 2), (tvk += Math.abs(even[b] - q.b[b]) / 2); if (Math.floor(b / PITCHES) !== 4) (turn += as[b]), (turnk += even[b]); }
        (out[3 + 2 * n + k] += tv), (out[3 + 3 * n + k] += tvk), (out[3 + 4 * n + k] += turn), (out[3 + 5 * n + k] += turnk), (out[3 + 6 * n + k] += far), (out[3 + 7 * n + k] += fark);
      });
    },
    act: () => {}, goal: () => {}, people: () => {}, hold: () => {},
  });
  for (const d of [0, 1]) {
    for (const r of day(seed, d)) {
      const { at } = labels.push(r), m = ring[at];
      labels.hist.encode(r, m.enc);
      if ((m.on = i++ % HZ === 0)) m.row.set(r), net.see(m.enc, r, m.sight), describe(m.enc, m.chi);
    }
    labels.drop();
  }
  return out;
});
const n = BETAS.length, s = sums.reduce((a, b) => a.map((v, i) => v + b[i])), N = s[0], of = (j: number) => Object.fromEntries(BETAS.map((b, k) => [b, round(s[3 + j * n + k] / N, 4)]));
const found = { moments: N, turns: round(s[1] / N, 4), offTheWay: round(s[2] / N, 4), nats: { asItIs: of(0), sharesKept: of(1) }, moved: { asItIs: of(2), sharesKept: of(3) }, turnsThen: { asItIs: of(4), sharesKept: of(5) }, offTheWayThen: { asItIs: of(6), sharesKept: of(7) } };
console.log(JSON.stringify(found, null, 1));
keep("eye", found);
