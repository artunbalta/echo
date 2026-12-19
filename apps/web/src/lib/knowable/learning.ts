import { probes } from "./challenge";
import { ContextNet } from "./contextNet";
import { LetterPolicy } from "./letterPolicy";
import { nameText } from "../i18n";
import type { Visit, Cost } from "./visit";
import type { Domain } from "./habits";
import { Policy, type Prompt } from "./network";
import { actionName, domains } from "./words";
import { scenes, story, storyLength } from "./notes";

// Store distributions, never a fitted reconstruction of a historical score.
export type Trial = {
  local?: { base: number; familiar: number; candidate: number };
  choices: string[];
  p: number[];
  baseline: number[];
  neural: number[];
  ablated: number[];
  fresh: boolean;
  prior: number[];
  // Village rules, frequency, network with trace, network without trace.
  mix: number[];
};
const replies = ["accept", "decline"];
export const nextSequence = (s: Visit) => Math.max(s.log.at(-1)?.seq ?? 0, s.actions?.at(-1)?.seq ?? 0) + 1;
type Observation = {
  seq: number;
  q: Prompt;
  pick: number;
  ignored: boolean;
  trial?: Trial;
  domain?: string;
  verb?: string;
};
const situation = (q: Prompt) => q.kind + "/" + q.key + "/" + [...q.choices].sort().join(",");
function events(s: Visit): Observation[] {
  const result: Observation[] = [];
  for (const x of s.log) {
    if (x.delegated) continue;
    result.push({
      seq: x.seq ?? 0,
      q: notePrompt(x.forecast.slot ?? x.scene % storyLength, x.cost, x.topic),
      pick: x.choice,
      ignored: !!x.ignored,
      trial: x.forecast.trial,
    });
  }
  for (const x of s.actions ?? []) {
    const choices = x.trial?.choices ?? [x.verb];
    result.push({
      seq: x.seq ?? 0,
      q: { kind: "object", key: x.kind, choices },
      pick: choices.indexOf(x.verb),
      ignored: !!x.ignored,
      trial: x.trial,
      domain: x.domain,
      verb: x.verb,
    });
  }
  return result.sort((a, b) => a.seq - b.seq);
}
export const notePrompt = (slot: number, cost: Cost, topic?: Domain): Prompt => ({
  kind: "story",
  key: String(slot),
  choices: replies,
  cost,
  topic,
});
const normalize = (a: number[]) => {
  const sum = a.reduce((s, x) => s + x, 0);
  return a.map((v) => v / sum);
};
const bucket = (q: Prompt) => (q.kind === "story" ? "story" : "object/" + q.key);
// Accumulate log-likelihood ratios, allowing an early advantage to decay.
// Keep a little mass on the losing prediction so it can recover after a shift.
const updateEdge = (edge: number, a: number, b: number) =>
  Math.max(-6, Math.min(6, 0.93 * edge + Math.log(a / b)));
const trust = (edge: number) => 0.12 + 0.76 / (1 + Math.exp(-0.8 * edge));
function combine(mix: number[], components: number[][]) {
  return components[0].map((_, i) => components.reduce((total, p, j) => total + mix[j] * p[i], 0));
}
function decayTrace(t: Map<string, number>) {
  for (const [k, v] of t) {
    if (Math.abs(v) < 0.055) t.delete(k);
    else t.set(k, 0.69 * v);
  }
}
// Two timescales. A transient trace changes even when there is only one
// feasible action. Such events have no target and earn no loss or gradient.
class Learner {
  letters = new LetterPolicy();
  contextual = new ContextNet();
  net = new Policy();
  control = new Policy();
  trace = new Map<string, number>();
  counts = new Map<string, number>();
  seen = new Set<string>();
  last?: Prompt;
  steps = 0;
  streams = {
    story: { n: 0, edge: 0, trace: 0 },
    object: { n: 0, edge: 0, trace: 0 },
  };
  frequency(q: Prompt) {
    return normalize(q.choices.map((id) => 1 + (this.counts.get(bucket(q) + "/" + id) ?? 0)));
  }
  observe(o: Observation) {
    if (o.ignored) return;
    const { q, pick } = o;
    const key = bucket(q) + "/" + q.choices[pick];
    if (o.trial) {
      const p = this.net.update(q, pick, this.trace);
      const control = this.control.update(q, pick);
      if (q.kind === "story") {
        this.letters.observe(q, pick, p[0], control[0]);
        this.contextual.observe(q, pick);
      }
      // Rebuild the gate on the retained prefix too. A correction must
      // remove indirect effects even from the mixing coefficient.
      const g = this.streams[q.kind];
      g.n++;
      const r = trust(g.trace);
      g.edge = updateEdge(g.edge, r * p[pick] + (1 - r) * control[pick], this.frequency(q)[pick]);
      g.trace = updateEdge(g.trace, p[pick], control[pick]);
      this.steps++;
      this.last = q;
    }
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
    this.seen.add(situation(q));
    if (!o.seq) return; // legacy rows have no reliable interleaving
    decayTrace(this.trace);
    if (q.kind === "story") {
      this.trace.set("answer", pick === 0 ? 1 : -1);
      this.trace.set("answer/" + q.cost, pick === 0 ? 1 : -1);
    } else {
      this.trace.set("recent/" + o.domain, 1);
      if (o.verb && o.domain !== "pace") this.trace.set("act/" + q.key + "/" + o.verb, 0.7);
      if (o.domain === "pace") this.trace.set("pace", o.verb === "run" ? 1 : -1);
    }
  }
  private ahead?: number[][];
  // Marginalise the 1+2+4+8+16+32 hypothetical histories with fixed
  // weights. Each branch has its own trace. No actual test replies enter.
  private nextSix() {
    if (this.ahead) return this.ahead;
    let states = [{ mass: 1, trace: this.trace }];
    this.ahead = probes.map(([cost, topic], i) => {
      const q = notePrompt(storyLength + i, cost, topic);
      const next: typeof states = [];
      let yes = 0;
      for (const branch of states) {
        const p = this.net.predict(q, branch.trace);
        yes += branch.mass * p[0];
        if (i === probes.length - 1) continue;
        for (const pick of [0, 1]) {
          const trace = new Map(branch.trace);
          decayTrace(trace);
          trace.set("answer", pick === 0 ? 1 : -1);
          trace.set("answer/" + cost, pick === 0 ? 1 : -1);
          next.push({ trace, mass: branch.mass * p[pick] });
        }
      }
      states = next;
      return [yes, 1 - yes];
    });
    return this.ahead;
  }
  forecast(q: Prompt, prior: number[], initial: Visit["initial"]): Trial {
    const index = Number(q.key) - storyLength;
    const sealed =
      q.kind === "story" &&
      index >= 0 &&
      index < 6 &&
      probes[index]?.[0] === q.cost &&
      probes[index]?.[1] === q.topic;
    let neural = sealed ? this.nextSix()[index] : this.net.predict(q, this.trace);
    let ablated = this.control.predict(q);
    const baseline = this.frequency(q);
    const { n, edge, trace } = this.streams[q.kind];
    // The established village forecast carries cold starts. Adapt only on
    // previous choices within this stream, leaving mass on each expert.
    const share = Math.min(0.8, Math.max(0, (n - 1) / 6));
    const gate = trust(edge),
      r = trust(trace);
    let mix = [1 - share, share * (1 - gate), share * gate * r, share * gate * (1 - r)];
    if (q.kind === "story") {
      const h = Math.max(1, Math.min(6, Number(q.key) - storyLength + 1));
      ({ prior, mix } = this.letters.blend(q, prior[0], neural[0], ablated[0], h));
      // The ordered six test questions follow 18 decisions. A snapshot
      // after six has twelve unseen decisions before test item one.
      // Ordinary village forecasts still predict the immediate next choice.
      const horizon = sealed ? h + Math.max(0, 18 - n) : 1;
      let context = (sealed ? undefined : this.contextual.opening(q)) ?? this.contextual.predict(q, horizon);
      // A visitor may opt into transfer before the first village note.
      // Never import the crossing into a frozen evaluation or update a
      // learned counter from it. Fade out as local evidence accumulates.
      if (!sealed && initial.length === 4 && n < 12) {
        const warm = this.contextual.fromCrossing(q, initial);
        if (warm !== undefined) {
          const cold = context ?? prior[0];
          const share = warm.weight * 0.85 * Math.min(1, (12 - n) / 5);
          context = cold + share * (warm.p - cold);
        }
      }
      if (context !== undefined) {
        // Keep the online head for individual deviations, including pace and actions.
        const online = this.streams.object.n > 0 ? 0.18 : 0.015;
        const adapt = (a: number[]) =>
          a.map((v, i) => online * v + (1 - online) * (i === 0 ? context : 1 - context));
        neural = adapt(neural);
        ablated = adapt(ablated);
        const fallback = 0.03;
        const structural = fallback / (mix[0] + mix[1]);
        mix = [structural * mix[0], structural * mix[1], (1 - fallback) * r, (1 - fallback) * (1 - r)];
      }
    }
    const p = combine(mix, [prior, baseline, neural, ablated]);
    return {
      choices: [...q.choices],
      p,
      neural,
      ablated,
      baseline,
      prior,
      mix,
      fresh: !this.seen.has(situation(q)),
    };
  }
}
// Visit snapshots are immutable. Training runs once per changed snapshot,
// never per frame. Dropping a row, ignoring one and reloading all share replay.
const cache = new WeakMap<Visit, Learner>();
function model(s: Visit) {
  let learner = cache.get(s);
  if (!learner) {
    learner = new Learner();
    for (const o of events(s)) learner.observe(o);
    cache.set(s, learner);
  }
  return learner;
}
export function predictTrial(s: Visit, q: Prompt, prior: number[]) {
  return model(s).forecast(q, prior, s.initial);
}
function describe(q: Prompt, tr: boolean) {
  if (q.kind === "story") {
    const slot = Number(q.key);
    const scene = story(slot, tr, true, scenes(tr, true));
    return {
      label: (tr ? "Köy notu " : "Village note ") + (slot + 1),
      choices: [...scene.options],
    };
  }
  return {
    label:
      q.key === "conversation"
        ? tr
          ? "Sohbet"
          : "Conversation"
        : nameText(tr ? "tr" : "en", q.key.replaceAll("-", " ")),
    choices: q.choices.map((id) => actionName(id, q.key, tr)),
  };
}
export function learningRows(s: Visit, tr = false) {
  return events(s).flatMap(({ seq: id, q, pick, ignored, trial }) => {
    if (!trial || !id) return [];
    const { label, choices } = describe(q, tr);
    const score = (p: number[]) => -Math.log(p[pick]);
    return [
      {
        ...trial,
        pick,
        id,
        kind: q.kind,
        label,
        chosen: choices[pick],
        choices,
        ignored,
        loss: score(trial.p),
        baselineLoss: score(trial.baseline),
        neuralLoss: score(trial.neural),
        ablatedLoss: score(trial.ablated),
      },
    ];
  });
}
const names: Record<string, string[]> = {
  bias: ["Bias", "Sabit"],
  story: ["Note", "Not"],
  object: ["Action", "Eylem"],
  answer: ["Last reply", "Son yanıt"],
  pace: ["Run / walk", "Koşu / yürüyüş"],
  quick: ["A moment", "Bir an"],
  delay: ["Time", "Zaman"],
  comfort: ["Sharing", "Paylaşım"],
};
function featureName(name: string, q: Prompt, tr: boolean) {
  const [type, k, key] = name.split("/");
  const i = tr ? 1 : 0;
  if (type === "situation" && key === "conversation") return tr ? "Sohbet" : "Conversation";
  if (type === "situation")
    return k === "story"
      ? (tr ? "Not " : "Note ") + (Number(key) + 1)
      : nameText(tr ? "tr" : "en", key.replaceAll("-", " "));
  if (type === "act") return (tr ? "Son · " : "Recent · ") + actionName(key, k, tr);
  if (type === "menu") return actionName(k, q.key, tr);
  const word = domains[k as Domain]?.[i] ?? names[k]?.[i] ?? k;
  if (type === "recent" || (type === "answer" && k)) return (tr ? "Son · " : "Recent · ") + word;
  return names[name]?.[i] ?? word;
}
export function networkView(s: Visit, tr = false) {
  const m = model(s);
  if (!m.last) return null;
  const q = m.last;
  const probe = m.net.inspect(q, m.trace);
  return {
    ...probe,
    ...describe(q, tr),
    steps: m.steps,
    features: probe.features.map(([name, value]) => ({
      name: featureName(name, q, tr),
      value,
    })),
  };
}

// Untrusted localStorage. Reject malformed menus, score vectors, order and
// delegated labels instead of importing them as measured observations.
export function readTrial(t: Trial | undefined, chosen: string, story = false): Trial | undefined {
  if (t === undefined) return;
  const ids = t.choices;
  if (
    !Array.isArray(ids) ||
    ids.length < 2 ||
    ids.length > 4 ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => typeof id === "string" && /^[\w-]{1,64}$/.test(id)) ||
    !ids.includes(chosen) ||
    (story && ids.join() !== replies.join()) ||
    typeof t.fresh !== "boolean"
  )
    throw Error("Invalid menu");
  for (const a of [t.p, t.baseline, t.neural, t.ablated, t.prior]) {
    if (
      !Array.isArray(a) ||
      a.length !== ids.length ||
      !a.every((n) => Number.isFinite(n) && n > 0 && n < 1) ||
      Math.abs(a.reduce((x, y) => x + y, 0) - 1) > 1e-9
    )
      throw Error("Invalid probability");
  }
  if (
    !Array.isArray(t.mix) ||
    t.mix.length !== 4 ||
    !t.mix.every((x) => Number.isFinite(x) && x >= 0 && x <= 1) ||
    combine(t.mix, [t.prior, t.baseline, t.neural, t.ablated]).some((v, i) => Math.abs(v - t.p[i]) > 1e-9)
  )
    throw Error("Invalid mixture");
  let local: Trial["local"];
  if (t.local !== undefined) {
    if (
      !story ||
      !t.local ||
      ![t.local.base, t.local.familiar, t.local.candidate].every((n) => Number.isFinite(n) && n > 0 && n < 1)
    )
      throw Error("Invalid local forecast");
    local = { base: t.local.base, familiar: t.local.familiar, candidate: t.local.candidate };
  }
  return {
    ...(local && { local }),
    prior: t.prior,
    mix: t.mix,
    choices: ids,
    p: t.p,
    baseline: t.baseline,
    neural: t.neural,
    ablated: t.ablated,
    fresh: t.fresh,
  };
}
