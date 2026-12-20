// Sparse, on-device policy. Each new input symbol gets a deterministic column.
// The two copies start identically and train on the same choices. The control
// cannot see recent behaviour. Neither copy sees the action it is predicting.
const width = 16;
const vector = () => new Float64Array(width);
type Column = { w: Float64Array; squares: Float64Array };
function column(key?: string): Column {
  const w = vector();
  if (key) {
    let seed = 2166136261;
    for (const c of key) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    for (let j = 0; j < width; j++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      w[j] = 0.38 * (seed / 2147483648);
    }
  }
  return { w, squares: vector() };
}
function step(c: Column, j: number, g: number, rate: number) {
  c.squares[j] += g * g;
  c.w[j] -= (rate * g) / Math.sqrt(0.08 + c.squares[j]);
}
type Input = [string, number];
export type Prompt = {
  kind: "story" | "object";
  key: string;
  topic?: string;
  cost?: string;
  choices: string[];
};
export function context(q: Prompt, trace?: Map<string, number>): Input[] {
  const x: Input[] = [
    ["bias", 0.6],
    [q.kind, 0.55],
    ["situation/" + q.kind + "/" + q.key, 0.65],
  ];
  if (q.cost) x.push(["cost/" + q.cost, 1.35]);
  if (q.topic) x.push(["topic/" + q.topic, 0.85]);
  if (q.kind === "object") {
    // Permuting buttons cannot change the prediction.
    for (const option of [...q.choices].sort()) x.push(["menu/" + option, 0.75 / Math.sqrt(q.choices.length)]);
  }
  trace?.forEach((value, key) => x.push([key, value]));
  return x;
}
export class Policy {
  private inputs = new Map<string, Column>();
  private outputs = new Map<string, Column>();

  private forward(q: Prompt, trace?: Map<string, number>) {
    const features = context(q, trace);
    const hidden = vector();
    const inputs = features.map(([key, v]) => {
      const c = this.inputs.get(key) ?? column(key);
      for (let j = 0; j < width; j++) hidden[j] += c.w[j] * v;
      return c;
    });
    for (let j = 0; j < width; j++) hidden[j] = Math.tanh(hidden[j]);
    const names = q.choices.map((id) => q.kind + "/" + id);
    const outputs = names.map((key) => this.outputs.get(key) ?? column());
    const logits = outputs.map((c) => hidden.reduce((s, h, j) => s + h * c.w[j], 0));
    const high = Math.max(...logits);
    const e = logits.map((l) => Math.exp(l - high));
    const sum = e.reduce((a, b) => a + b, 0);
    return { p: e.map((v) => v / sum), hidden, features, inputs, outputs, names };
  }
  predict(q: Prompt, trace?: Map<string, number>) {
    return this.forward(q, trace).p;
  }
  inspect(q: Prompt, trace: Map<string, number>) {
    const { p, hidden, features, inputs, outputs } = this.forward(q, trace);
    return {
      p,
      features,
      hidden: Array.from(hidden),
      inputWeights: Array.from(hidden, (_, j) => inputs.map((c) => c.w[j])),
      outputWeights: outputs.map((c) => Array.from(c.w)),
    };
  }
  update(q: Prompt, chosen: number, trace?: Map<string, number>) {
    const { p, hidden, features, inputs, outputs, names } = this.forward(q, trace);
    // Softmax cross-entropy gradient, with the pre-update output weights.
    const dh = vector();
    outputs.forEach((c, i) => {
      const d = p[i] - (i === chosen ? 1 : 0);
      for (let j = 0; j < width; j++) {
        dh[j] += d * c.w[j];
        step(c, j, d * hidden[j], 0.15);
      }
      this.outputs.set(names[i], c);
    });
    features.forEach(([name, x], i) => {
      for (let j = 0; j < width; j++) step(inputs[i], j, x * (1 - hidden[j] ** 2) * dh[j], 0.095);
      this.inputs.set(name, inputs[i]);
    });
    return p;
  }
}
