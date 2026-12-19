import { weights, calibration } from "./evidenceWeights.json";
import { residual, transfer } from "./prefixWeights.json";
import type { Example } from "./visit";
import type { Prompt } from "./network";

// The same feature order as scripts/trainEvidence.py. The head sees only
// answered notes and the query, never a player identifier, slot or outcome.
const index = (q: Prompt) => (q.cost === "quick" ? 0 : q.cost === "delay" ? 1 : 2);
type Event = { cost: number; topic?: string; x: number };
export class ContextNet {
  private past: Event[] = [];
  observe(q: Prompt, pick: number) {
    this.past.push({ cost: index(q), topic: q.topic, x: 1 - 2 * pick });
    if (this.past.length > 24) this.past.shift();
  }
  // Order shared with encode() in trainEvidence.py. Identity is used only
  // to test equality of two subjects. The cost of a request is observable.
  features(q: Prompt, h: number) {
    const s = this.past,
      n = s.length,
      k = index(q),
      last = s[n - 1].x;
    const cell = () => ({ count: 0, total: 0 });
    const costs = Array.from({ length: 3 }, cell),
      topics = new Map<string | undefined, ReturnType<typeof cell>>(),
      blocks = Array.from({ length: 12 }, cell);
    let total = 0,
      pairs = 0,
      even = 0,
      changes = 0,
      lag = 0,
      tail = 0,
      early = 0,
      recent = 0,
      trend = 0,
      alignment = 0;
    const cut = Math.max(1, Math.floor(n / 2));
    for (let i = 0; i < n; i++) {
      const { cost, topic, x } = s[i];
      if (!topics.has(topic)) topics.set(topic, cell());
      for (const g of [costs[cost], topics.get(topic)!, blocks[3 * Math.floor(i / 6) + cost]]) {
        g.count++;
        g.total += x;
      }
      total += x;
      if (i < cut) early += x;
      if (i >= n - 6) recent += x;
      if (i >= 2) lag += s[i - 2].x * x;
      trend += x * (2 * i + 1 - n);
      alignment += x * [1, -0.75, -0.25][cost];
      if (i) {
        const prod = x * s[i - 1].x;
        pairs += prod;
        if (i % 2) even += prod;
        if (i >= n - 5) tail += prod;
        if (prod < 0) changes++;
      }
    }
    const stats = (groups: typeof costs) => {
      let weight = 0,
        dot = 0,
        sum = 0;
      for (const { count, total } of groups) {
        weight += count * (count - 1);
        dot += total * total - count;
        sum += Math.abs(total);
      }
      return { dot, weight, corr: dot / (1 + weight), abs: sum / n };
    };
    const a = stats(costs),
      b = stats([...topics.values()]),
      z = stats(blocks);
    const rate = ({ total, count }: ReturnType<typeof cell>) => total / (1 + count);
    const rates = costs.map(rate),
      pc = costs[k].count,
      fc = rates[k];
    const current = topics.get(q.topic) ?? cell(),
      pt = current.count,
      ft = rate(current),
      other = (total - current.total) / (1 + n - pt);
    const mu = total / n,
      r = recent / Math.min(6, n);
    let center = 0,
      local = 0,
      both = 0,
      without = 0,
      moment = 0,
      localCount = 0,
      bothCount = 0,
      lastTopic = 0,
      lastCount = 0,
      late = 0,
      lateCount = 0,
      offset = 0,
      sum6 = 0,
      alternates = 0;
    for (let i = 0; i < n; i++) {
      const { cost, topic, x } = s[i],
        rc = rates[cost],
        rt = rate(topics.get(topic)!);
      if (cost === k) {
        center += x - rt;
        if (i >= n - 6) {
          local += x;
          localCount++;
        }
        if (topic === q.topic) {
          both += x;
          bothCount++;
        }
      }
      if (topic === q.topic) {
        offset += x - rc;
        if (i >= n - 6) {
          lastTopic += x;
          lastCount++;
        }
        if (i >= 6) {
          late += x;
          lateCount++;
        }
      } else without += x - rc;
      moment += x * rc * rt;
      if (i < 6) sum6 += x;
      if (i % 2 === 0) alternates += x;
    }
    let unanimous = 0,
      conflicts = 0,
      repeated = 0;
    for (const g of topics.values())
      if (g.count > 1) {
        if (Math.abs(g.total) === g.count) unanimous++;
        conflicts += Math.abs(g.total) - g.count;
        repeated += Math.abs(g.total);
      }
    const first = topics.get(s[0].topic)!;
    const end = (m: number) => s.slice(-m).reduce((v, e) => v + e.x, 0) / Math.min(m, n);
    return [
      n / 18,
      (h - 1) / 17,
      1 / h,
      (n + h) % 2,
      Number(h === 1),
      mu,
      Math.abs(mu),
      Number(Math.abs(total) === n),
      last,
      s[0].x,
      end(2),
      end(3),
      r,
      early / cut,
      trend / (n * n),
      Math.abs(r - mu),
      h % 2 ? last : -last,
      pairs / Math.max(1, n - 1),
      even / Math.max(1, Math.floor(n / 2)),
      (pairs - even) / Math.max(1, Math.floor((n - 1) / 2)),
      tail / Math.max(1, Math.min(5, n - 1)),
      lag / Math.max(1, n - 2),
      Number(n > 1 && pairs === 1 - n),
      Math.min(4, changes) / 4,
      a.corr,
      b.corr,
      z.corr,
      Math.max(...rates) - Math.min(...rates),
      a.abs,
      b.abs,
      Number(k === 0),
      Number(k === 1),
      alignment / n,
      ...rates,
      pc / 6,
      fc,
      fc - mu,
      center / (1 + pc),
      local / (1 + localCount),
      Math.min(6, pt) / 6,
      ft,
      ft - mu,
      offset / (1 + pt),
      other,
      ft - other,
      both / (1 + bothCount),
      lastTopic / (1 + lastCount),
      (costs[k].total - both) / (1 + pc - bothCount),
      rate(first),
      first.count / n,
      (total - sum6) / (1 + Math.max(n - 6, 0)),
      sum6 / (1 + Math.min(n, 6)),
      alternates / (1 + Math.ceil(n / 2)),
      blocks[3 * Math.floor((n - 1) / 6) + k].total / 2,
      z.weight / 18,
      Number(z.dot === -z.weight && z.weight > 0),
      unanimous / 5,
      Number(pt > 0 && Math.abs(ft) > 0.49),
      without / (1 + n - pt),
      conflicts / n,
      repeated / n,
      moment / n,
      late / (1 + lateCount),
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
  // Short, medium and long contexts share all five neural estimators.
  // Keep the public entry point for short histories.
  opening(q: Prompt) {
    if (!this.past.length || this.past.length > 5) return;
    return this.estimate(q, 1);
  }
  predict(q: Prompt, h: number) {
    if (this.past.length < 3) return;
    return this.estimate(q, h);
  }
  // Only available when the visitor enabled the four ferry choices.
  // These inputs are neither village observations nor readiness events.
  fromCrossing(q: Prompt, examples: readonly Example[]) {
    const n = this.past.length;
    if (n >= 12 || examples.length !== 4) return;
    const k = index(q);
    const ferry = examples.map((e) => 1 - 2 * e.choice);
    const costs = [ferry[0], (ferry[1] + ferry[3]) / 2, ferry[2]];
    const mean = ferry.reduce((x, y) => x + y, 0) / 4;
    let agreement = 0;
    let total = 0,
      local = 0,
      count = 0,
      related = 0,
      matches = 0;
    let recent = 0,
      last = 0,
      pairs = 0,
      alignment = 0,
      trend = 0;
    for (let i = 0; i < n; i++) {
      const { cost, topic, x } = this.past[i];
      agreement += x * (0.6 * mean + 0.4 * costs[cost]);
      total += x;
      if (cost === k) {
        local += x;
        count++;
      }
      if (topic === q.topic) {
        related += x;
        matches++;
      }
      if (i >= n - 3) recent += x;
      pairs += last * x;
      last = x;
      alignment += x * [0.52, -0.39, -0.13][cost];
      trend += x * (2 * i + 1 - n);
    }
    const f = [
      n / 12,
      Number(k === 0),
      Number(k === 1),
      total / (n + 1),
      local / (count + 1),
      count / 6,
      related / (matches + 1),
      matches / 6,
      recent / (1 + Math.min(3, n)),
      last,
      pairs / (n + 1),
      alignment / (n + 1),
      trend / (1 + n) ** 2,
      mean,
      costs[k],
      ...costs,
    ];
    // Only retained player choices enter this consistency check.
    // Two contrary replies to a unanimous crossing cut its weight in half.
    const weight = 1 / (1 + (Math.min(0, agreement) / 2) ** 2);
    return { p: 1 / (1 + Math.exp(-forward(f, transfer)[0])), weight };
  }
  private estimate(q: Prompt, h: number) {
    const n = this.past.length;
    const f = this.features(q, h);
    const a = pool(f, 0, 3),
      b = pool(f, 3, 5);
    // Each family estimates the same random-effects process vs different
    // alternatives. The ratios put evidence from both populations on a
    // common scale without including their shared head twice.
    function combine(weights: number[]) {
      let sum = 0.3 * a[0] + 0.7 * b[0],
        mass = 1;
      for (let i = 0; i < 8; i++) {
        const z = i < 4 ? a : b;
        const j = 1 + (i % 4);
        const r = (weights[i] * z[j + 5]) / Math.max(1e-5, z[5]);
        sum += r * z[j];
        mass += r;
      }
      return sum / mass - 0.5;
    }
    // For next-choice forecasts, give sustained changes more weight than
    // mechanical repetition. The separate long-range setting stays fixed.
    const short = combine(
      h === 1
        ? [0.21, 0.25, 0.55, 0.24, 0.04, 0.015, 0.02, 0.06]
        : [0.085, 0.075, 0.11, 0.17, 0.01, 0.02, 0.02, 0.02],
    );
    // A bounded residual trained jointly on next-choice error and
    // profile-specific risk limits. No adjustment to frozen checkpoints.
    if (h === 1 && n < 12) {
      const delta = forward([...f, short], residual)[0] / 10;
      return bound(0.5 + short + Math.max(-0.08, Math.min(0.08, delta)));
    }
    // The calibration head needs several observations per cost level.
    // Ramp it in gradually. Never branch on prompt ID or a player label.
    const support = Math.min(1, Math.max(0, (n - 12) / 6));
    if (!support) return bound(0.5 + short);
    const prior = [0.06, 0.05, 0.05, 0.05, 0.1, 0.14, 0.1, 0.35];
    const main = combine(prior),
      cautious = combine(prior.map((v, i) => v * [0.35, 0.35, 0.25, 0.55, 0.5, 0.7, 1.3, 1.3][i]));
    const depth = 0.1 * (f[30] - 0.75 * f[31] - 0.25 * (1 - f[30] - f[31]));
    const candidates = [main, 0.5 * f[5], 0.5 * f[37], 0.5 * f[42], depth, b[0] - 0.5, a[2] - 0.5, cautious];
    const modifiers = [1, f[5] ** 2, f[32], f[27] - 0.7, f[25], f[26], a[5] - 0.5, b[5] - 0.5, f[17]];
    let calibrated = main,
      j = 0;
    for (const factor of modifiers) for (const x of candidates) calibrated += factor * x * calibration[j++];
    // For a player with little net direction, reduce the risk of treating
    // noise as a stable preference. Leave strongly one-sided histories alone.
    calibrated *= 1 - 0.04 * Math.max(0, 1 - 2 * Math.abs(f[5]));
    return bound(0.5 + short + support * (calibrated - short));
  }
}
const bound = (p: number) => Math.min(0.999, Math.max(0.001, p));
function pool(f: number[], start: number, end: number) {
  const avg = Array<number>(10).fill(0);
  for (let i = start; i < end; i++) {
    const raw = forward(f, weights[i]);
    const peak = Math.max(...raw.slice(5));
    let denom = 0;
    for (let k = 5; k < 10; k++) denom += raw[k] = Math.exp(raw[k] - peak);
    for (let k = 0; k < 5; k++) {
      avg[k] += 1 / (1 + Math.exp(-raw[k])) / (end - start);
      avg[k + 5] += raw[k + 5] / denom / (end - start);
    }
  }
  return avg;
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
  return x;
}
