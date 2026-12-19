import type { Prompt } from "./network";

// Posterior predictive means of Bernoulli models with symmetric priors.
// Counter index 0 denotes accepting. No training reply enters its own forecast.
type Pair = [number, number];
const at = (pair: Pair | undefined, alpha = 1) =>
  pair ? (pair[0] + alpha) / (pair[0] + pair[1] + 2 * alpha) : 0.5;
const initial = [0.13, 0.18, 0.115, 0.035, 0.1, 0.09, 0.22, 0.065, 0.065];
// diffuse null, cost, topic, cost+topic, transition, recent, frequency, network, trace-free network
export class LetterPolicy {
  private cells = new Map<string, Pair>();
  private edge = initial.map(() => 0);
  private last = -1;
  private recency: Pair = [0, 0];
  private n = 0;
  private keys(q: Prompt) {
    return ["cost/" + q.cost, "topic/" + q.topic, "pair/" + q.cost + "/" + q.topic, "from/" + this.last, "all"];
  }
  private forecasts(q: Prompt, net: number, control: number, horizon: number) {
    const [cost, topic, both, previous, all] = this.keys(q).map((k) => this.cells.get(k));
    // For a sealed multi-step forecast marginalize over prior *possible*
    // replies. Never condition on actual answers in the held-out block.
    let chain = at(previous, 0.5);
    for (let k = 1; k < horizon; k++)
      chain = chain * at(this.cells.get("from/0"), 0.5) + (1 - chain) * at(this.cells.get("from/1"), 0.5);
    return [0.5, at(cost), at(topic), at(both), chain, at(this.recency, 0.65), at(all), net, control];
  }
  observe(q: Prompt, pick: number, net: number, control: number) {
    const p = this.forecasts(q, net, control, 1);
    for (let k = 0; k < p.length; k++) {
      const likelihood = pick === 0 ? p[k] : 1 - p[k];
      this.edge[k] = 0.985 * this.edge[k] + Math.log(Math.max(1e-12, likelihood));
    }
    for (const key of this.keys(q)) {
      const pair = this.cells.get(key) ?? [0, 0];
      pair[pick]++;
      this.cells.set(key, pair);
    }
    this.recency[0] *= 0.69;
    this.recency[1] *= 0.69;
    this.recency[pick]++;
    this.last = pick;
    this.n++;
  }
  blend(q: Prompt, village: number, net: number, control: number, horizon: number) {
    if (this.n < 2) return { prior: [village, 1 - village], mix: [1, 0, 0, 0] };
    const p = this.forecasts(q, net, control, horizon);
    const max = Math.max(...this.edge);
    const raw = this.edge.map((v, k) => initial[k] * Math.exp(0.9 * (v - max)));
    // Reduce the network weight if its earlier predictions have
    // lower log evidence. Neither held-out choices nor outcomes
    // from other players can influence the gate.
    const best = Math.max(...this.edge.slice(0, 7));
    for (const k of [7, 8]) {
      const lead = this.edge[k] - best;
      raw[k] *= 0.08 + 0.92 / (1 + Math.exp(-1.8 * (lead - 0.7)));
    }
    const sum = raw.reduce((a, b) => a + b, 0);
    // Keep some mass for village evidence and leave a path back to
    // other experts after a change in behaviour.
    const w = raw.map((v, k) => 0.86 * ((0.985 * v) / sum + 0.015 * initial[k]));
    const structural = 0.14 + w.slice(0, 6).reduce((a, b) => a + b, 0);
    const prob = (0.14 * village + w.slice(0, 6).reduce((s, v, k) => s + v * p[k], 0)) / structural;
    return { prior: [prob, 1 - prob], mix: [structural, ...w.slice(6)] };
  }
}
