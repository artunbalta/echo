import weights from "./contextWeights.json";
import type { Prompt } from "./network";

// The same feature order as scripts/trainContexts.py. The head sees only
// answered notes and the query, never a player identifier, slot or outcome.
const index = (q: Prompt) => (q.cost === "quick" ? 0 : q.cost === "delay" ? 1 : 2);
type Event = { cost: number; topic?: string; x: number };
export class ContextNet {
  private past: Event[] = [];
  observe(q: Prompt, pick: number) {
    this.past.push({ cost: index(q), topic: q.topic, x: 1 - 2 * pick });
    if (this.past.length > 24) this.past.shift();
  }
  features(q: Prompt, h: number) {
    const s = this.past,
      n = s.length,
      k = index(q);
    const c = [0, 0, 0],
      count = [0, 0, 0];
    let tot = 0,
      z = 0,
      nt = 0,
      side = 0,
      even = 0,
      odd = 0,
      lag = 0,
      tail = 0,
      same = 0;
    const cut = Math.floor(n / 2);
    let first = 0,
      recent = 0,
      last3 = 0;
    let trend = 0;
    const topics = new Map<string | undefined, number>();
    const blocks = new Array<number>(12).fill(0);
    for (let i = 0; i < n; i++) {
      const { cost, topic, x } = s[i];
      trend += x * (i + 1);
      topics.set(topic, (topics.get(topic) ?? 0) + x);
      blocks[3 * Math.floor(i / 6) + cost] += x;
      c[cost] += x;
      count[cost]++;
      tot += x;
      if (i < cut) first += x;
      if (i >= n - 6) recent += x;
      if (i >= n - 3) last3 += x;
      if (topic === q.topic) {
        nt++;
        z += x;
      }
      if (i > 0) {
        const prod = x * s[i - 1].x;
        side += prod;
        if (i % 2) even += prod;
        else odd += prod;
        if (i >= n - 5) tail += prod;
        if (topic === s[i - 1].topic) same += prod;
      }
      if (i >= 2) lag += x * s[i - 2].x;
    }
    const r = c.map((v, i) => v / (1 + count[i]));
    let residual = 0;
    for (const a of s) if (a.topic === q.topic) residual += a.x - r[a.cost];
    const mean = tot / n,
      last = s[n - 1].x,
      parity = h % 2 ? 1 : -1;
    return [
      n / 18,
      (h - 1) / 5,
      parity,
      mean,
      Math.abs(mean),
      Number(Math.abs(tot) === n),
      last,
      last3 / 3,
      recent / Math.min(n, 6),
      first / cut,
      (tot - first) / (n - cut),
      side / (n - 1),
      even / cut,
      odd / Math.floor((n - 1) / 2),
      lag / (n - 2),
      tail / Math.min(5, n - 1),
      r[k],
      r[k] - mean,
      count[k] / 6,
      Math.max(...r) - Math.min(...r),
      Number(k === 0),
      Number(k === 1),
      ...r,
      Math.min(nt, 4) / 4,
      z / (nt + 1),
      (z - nt * mean) / (nt + 1),
      residual / (nt + 1),
      same / 5,
      last * parity,
      Number(side === 1 - n),
      blocks.reduce((s, x) => s + Math.abs(x), 0) / n,
      [...topics.values()].reduce((s, x) => s + Math.abs(x), 0) / n,
      c.reduce((s, x) => s + Math.abs(x), 0) / n,
      Math.abs(mean - recent / Math.min(6, n)),
      trend / (n * n),
      Math.abs(first / cut - (tot - first) / (n - cut)),
    ];
  }
  // Marginal likelihood of an ordered binary sequence under a uniform
  // Bernoulli prior. The ratio compares three rates with a shared rate.
  anchor(q: Prompt) {
    const n = this.past.length,
      num = [0, 0, 0],
      den = [0, 0, 0];
    let yes = 0,
      recent = 0,
      ratio = 1;
    for (let i = 0; i < n; i++) {
      const { cost: k, x } = this.past[i];
      const hit = x === 1;
      const local = (1 + (hit ? num[k] : den[k] - num[k])) / (den[k] + 2);
      const all = (1 + (hit ? yes : i - yes)) / (i + 2);
      ratio *= local / all;
      den[k]++;
      if (hit) {
        yes++;
        num[k]++;
        if (i >= n - 6) recent++;
      }
    }
    const f = (yes + 1) / (n + 2),
      k = index(q);
    const shared = f + ((yes + 0.65) / (n + 1.3) - f) * Math.abs(2 * f - 1) ** 4;
    const odds = (0.18 * ratio) ** 1.25;
    const p = (shared + (odds * (num[k] + 0.8)) / (den[k] + 1.6)) / (1 + odds);
    const drift = recent - (Math.min(6, n) * yes) / n;
    return { p, weight: 0.36 / (1 + (drift / 1.95) ** 4) };
  }
  predict(q: Prompt, h: number) {
    if (this.past.length < 3) return;
    const inputs = this.features(q, h);
    const raw =
      0.2 * forward(inputs, weights[0]) + 0.4 * forward(inputs, weights[1]) + 0.4 * forward(inputs, weights[2]);
    // Shrink noisy estimates. Preserve strong conditional signals and
    // reduce the pull of the long-term rate after a change of direction.
    const { p, weight } = this.anchor(q);
    return raw + ((p - raw) * weight) / (1 + ((raw - p) / 0.32) ** 4);
  }
}
function forward(inputs: number[], weights: number[][][]) {
  let x = inputs;
  for (let l = 0; l < weights.length; l++) {
    const w = weights[l],
      y = new Array<number>(w.length);
    for (let j = 0; j < w.length; j++) {
      const row = w[j];
      let m = row[0];
      for (let k = 0; k < x.length; k++) m += row[k + 1] * x[k];
      y[j] = l === weights.length - 1 ? m : m / (1 + Math.exp(-m));
    }
    x = y;
  }
  return Math.max(0.001, Math.min(0.999, 1 / (1 + Math.exp(-x[0]))));
}
