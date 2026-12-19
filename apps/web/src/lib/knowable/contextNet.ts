import opening from "./openingWeights.json";
import gate from "./gateWeights.json";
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
    const occurrences = new Map<string | undefined, number>();
    const blocks = new Array<number>(12).fill(0);
    for (let i = 0; i < n; i++) {
      const { cost, topic, x } = s[i];
      trend += x * (i + 1);
      occurrences.set(topic, (occurrences.get(topic) ?? 0) + 1);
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
    // Distinguish a repeated subject from a general preference. Pair
    // correlations exclude self-pairs and work with uneven exposure.
    const contrasts = (sums: number[], sizes: number[]) =>
      sums.reduce((a, v, i) => a + v * v - sizes[i], 0) / (1 + sizes.reduce((a, v) => a + v * (v - 1), 0));
    const signed = (keep: (a: Event, i: number) => boolean) => {
      let v = 0,
        m = 0;
      for (let i = 0; i < n; i++)
        if (keep(s[i], i)) {
          v += s[i].x;
          m++;
        }
      return v / (1 + m);
    };
    let centered = 0,
      alignment = 0,
      different = 0,
      sumOdd = 0,
      longestStart = 0,
      longestEnd = 0;
    for (let i = 0; i < n; i++) {
      const { x, cost, topic } = s[i];
      if (cost === k) centered += x - topics.get(topic)! / (1 + occurrences.get(topic)!);
      alignment += x * (cost === 0 ? 1 : cost === 1 ? -0.75 : -0.25);
      if (i % 2) sumOdd += x;
      if (i && s[i - 1].x !== x) different++;
    }
    while (longestStart < n - 1 && s[longestStart + 1].x === s[0].x) longestStart++;
    while (longestEnd < n - 1 && s[n - 2 - longestEnd].x === last) longestEnd++;
    const endMean = (m: number) => s.slice(-m).reduce((sum, v) => sum + v.x, 0) / Math.min(m, n);
    return [
      n / 18,
      (h - 1) / 17,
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
      signed((_, i) => i < 6),
      signed((_, i) => i >= 6),
      signed((a) => a.topic === s[0].topic),
      occurrences.get(s[0].topic)! / n,
      signed((a, i) => a.cost === k && i >= n - 6),
      signed((a, i) => a.cost === k && i < n - 6),
      signed((a, i) => a.topic === q.topic && i >= n - 6),
      signed((a) => a.topic === q.topic && a.cost === k),
      centered / (1 + count[k]),
      contrasts(c, count),
      contrasts([...topics.values()], [...occurrences.values()]),
      alignment / n,
      different === 0 ? 1 : -1,
      different === n - 1 ? -1 : 1,
      Math.min(different, 4) / 4,
      s[0].x,
      sumOdd / cut,
      endMean(2),
      s.slice(0, Math.max(1, n - 3)).reduce((sum, a) => sum + a.x, 0) / Math.max(1, n - 3),
      endMean(9),
      endMean(12),
      Math.abs(last3 / 3 - mean),
      longestStart / (n - 1),
      longestEnd / (n - 1),
      1 / h,
      Number(h === 1),
      Number(h > 6),
      (n + h) % 2,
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
  // With just a handful of replies there is too little history for
  // correlation and lag features. Use only the observed slots and query.
  opening(q: Prompt) {
    const n = this.past.length;
    if (n === 0 || n > 5) return;
    const f = Array<number>(34).fill(0);
    const k = index(q);
    for (let i = 0; i < n; i++) {
      const { x, cost, topic } = this.past[i];
      f[i] = x;
      f[5 + i] = Number(cost === k);
      f[10 + i] = Number(topic === q.topic);
      f[15 + i] = x * f[5 + i];
      f[20 + i] = x * f[10 + i];
      f[25 + i] = Number(cost === 0) - Number(cost === 1);
      f[32] += x / n;
      f[33] = x;
    }
    f[30] = Number(k === 0);
    f[31] = Number(k === 1);
    return 1 / (1 + Math.exp(-forward(f, opening)[0]));
  }
  predict(q: Prompt, h: number) {
    if (this.past.length < 3) return;
    const inputs = this.features(q, h);
    let smooth = 0,
      episodic = 0,
      evidence = 0;
    for (const params of weights) {
      const [a, b, c] = forward(inputs, params).map((v) =>
        Math.max(0.001, Math.min(0.999, 1 / (1 + Math.exp(-v)))),
      );
      smooth += a / weights.length;
      episodic += b / weights.length;
      evidence += c / weights.length;
    }
    // A single player can move between regimes. Score the available
    // forecasts from the observed context again at every decision.
    const latent = [...inputs, evidence, smooth - 0.5, episodic - 0.5, Math.abs(smooth - episodic)];
    const logits = forward(latent, gate);
    const n = this.past.length,
      count = inputs[18] * 6;
    const options = [
      smooth,
      episodic,
      0.5 + (0.5 * inputs[3] * n) / (n + 1),
      0.5 + (0.5 * inputs[16] * (count + 1)) / (count + 1.65),
      0.5 + 0.4 * inputs[26],
      0.5,
      0.5 + 0.38 * inputs[8],
      0.5 + 0.455 * inputs[30],
      0.5 + 0.5 * inputs[6] * Math.pow(0.7, h),
    ];
    // Account for uncertain regime membership. Near-term transfer is most
    // useful for histories aligned with the usual ordering of task costs.
    // When the forecast skips a block of replies, favour episodic changes.
    const support = Math.min(1, (n - 3) / 12);
    if (h > 6) logits[0] -= 0.35;
    else logits[0] += support * (0.45 + 3 * (evidence - 0.5) + 2 * Math.max(-0.4, Math.min(0.4, inputs[49])));
    const max = Math.max(...logits);
    let total = 0,
      value = 0;
    for (let j = 0; j < logits.length; j++) {
      const w = Math.exp(logits[j] - max);
      value += options[j] * w;
      total += w;
    }
    let result = value / total;
    if (h > 6) return result;
    // Gentle regularisation after repeated observations. Downweight weak
    // contrasts without destroying an alternating or drifting pattern.
    const shrink = (target: number, amount: number) => {
      result += support * amount * (target - result);
    };
    const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
    const [polar, serial, spread, consistency, drift] = [
      inputs[4],
      inputs[11],
      inputs[19],
      inputs[34],
      inputs[35],
    ];
    const stable = sigmoid(8 * (polar - 0.4)) * sigmoid(9 * (0.49 - spread)) * Math.exp(-((3 * drift) ** 2));
    shrink(options[2], 0.25 * stable * (1 - sigmoid(12 * (serial - 0.69))));
    shrink(options[2], 0.86 * polar ** 14);
    const weak = Math.exp(-7 * consistency ** 2 - (1.45 * drift) ** 4);
    shrink(0.5, 0.45 * weak * (1 - serial ** 4));
    shrink(options[3], 0.39 * sigmoid(10 * (spread - 1.15)) * (1 - serial ** 4));
    return result;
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
  return x;
}
