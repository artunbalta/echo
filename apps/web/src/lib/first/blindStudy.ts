import { newReportId } from "./field";
import { completed, comparisons, protocol, quantization, type Gains, type StudyReport } from "./studyReports";
import { answerProbe, probes } from "../knowable/challenge";
import { scenes, story, storyLength } from "../knowable/notes";
import { decideVisit, forecastNote, type Choice, type Cost, type Visit } from "../knowable/visit";

// Each group of six includes two quick, two delay and two comfort questions.
// Pairs stay together. Only the reply labels' positions change across people.
const training = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 21];
const contextRate: Record<Cost, number> = { quick: 0.65, delay: 0.4, comfort: 0.45 };
type Row = {
  id: string;
  first: Choice[];
  visit: Visit;
  count: number;
  noTrace?: number[];
  middle?: number[];
  tail?: number[];
  noNetworks?: number[];
};
export type StudySession = Row & { current: ReturnType<typeof prepare> };

function note(index: number, accepted: boolean) {
  return story(training[index], false, accepted, scenes(false, accepted));
}

function prepare(row: Row) {
  const { visit, count } = row;
  if (count >= completed) return null;
  if (count < training.length) {
    const q = note(count, visit.log.at(-1)?.choice === 0);
    const forecast = forecastNote(visit, q.cost, q.topic, training[count]);
    return { line: q.line, options: q.options, forecast, topic: q.topic };
  }
  const [line, a, b] = probes[count - training.length][2];
  return { line, options: [a, b], forecast: null, topic: undefined };
}

export function startStudy(): StudySession {
  const bits = crypto.getRandomValues(new Uint8Array(12));
  const first: Choice[] = [];
  for (let i = 0; i < completed; i += 6) {
    const order = new Map<Cost, Choice>();
    for (let j = i; j < i + 6; j++) {
      const cost = j < training.length ? note(j, true).cost : probes[j - training.length][0];
      const previous = order.get(cost);
      const position = (previous === undefined ? bits[i / 2 + order.size] % 2 : 1 - previous) as Choice;
      order.set(cost, position);
      first.push(position);
    }
  }
  const row = { id: newReportId(), visit: { initial: [], log: [] }, first, count: 0 };
  return { ...row, current: prepare(row) };
}

export function answerStudy(s: StudySession, index: number, pick: Choice): StudySession {
  const { current } = s;
  if (index !== s.count || !current || (pick !== 0 && pick !== 1)) return s;
  let visit = s.visit;
  const count = index + 1;
  if (current.forecast) {
    visit = decideVisit(visit, "village", index, current.forecast, pick, current.topic);
  } else {
    visit = { ...visit, challenge: answerProbe(visit.challenge!, index - training.length, pick) };
  }
  // The game freezes both Echo checkpoints and the frequency control itself.
  // Snapshot its no-trace control on the same prefix, before showing probe 1.
  const predict = (v: Visit) =>
    probes.map(([cost, topic], i) => forecastNote(v, cost, topic, storyLength + i).trial!);
  const middle = count === 12 ? predict(visit).map((t) => t.p[0]) : s.middle;
  const atEnd = count === training.length ? predict(visit) : undefined;
  const noTrace = atEnd?.map((t) => t.ablated[0]) ?? s.noTrace;
  // Drop both neural contributions. The other experts retain their fitted
  // relative weights. This isolates a prediction-time contribution.
  const noNetworks =
    atEnd?.map((t) => (t.prior[0] * t.mix[0] + t.baseline[0] * t.mix[1]) / (t.mix[0] + t.mix[1])) ?? s.noNetworks;
  // Fit from an empty state with the same final six contexts. Strip
  // previous scores so the earlier history cannot enter through metadata.
  let tail = s.tail;
  if (atEnd) {
    let recent: Visit = { initial: [], log: [] };
    for (const d of visit.log.slice(-6)) {
      const f = forecastNote(recent, d.cost, d.topic, d.forecast.slot);
      recent = decideVisit(recent, d.speaker, recent.log.length, f, d.choice, d.topic);
    }
    tail = recent.challenge!.early.echo;
  }
  const row = { id: s.id, first: s.first, visit, count, noTrace, middle, tail, noNetworks };
  return { ...row, current: prepare(row) };
}

export function studyScores(s: StudySession) {
  const c = s.visit.challenge;
  if (
    !c?.late ||
    !s.noTrace ||
    !s.middle ||
    !s.tail ||
    !s.noNetworks ||
    s.count !== completed ||
    c.answers.length !== probes.length
  )
    return null;
  function brier(p: number[]) {
    return p.reduce((sum, x, i) => sum + (x - (1 - c!.answers[i])) ** 2, 0) / probes.length;
  }
  const losses = {
    echo: brier(c.late.echo),
    frequency: brier(c.late.frequency),
    early: brier(c.early.echo),
    middle: brier(s.middle),
    tail: brier(s.tail),
    noNetworks: brier(s.noNetworks),
    context: brier(probes.map(([cost]) => contextRate[cost])),
    neutral: 0.25,
    network: brier(c.late.neural),
    noTrace: brier(s.noTrace),
  };
  const gains: Gains = {
    frequency: losses.frequency - losses.echo,
    early: losses.early - losses.echo,
    context: losses.context - losses.echo,
    neutral: losses.neutral - losses.echo,
    trace: losses.noTrace - losses.network,
  };
  return { losses, gains };
}

export function studyReport(s: StudySession, share: boolean): StudyReport {
  const base = { schema: protocol, id: s.id, answered: s.count };
  const scores = share ? studyScores(s) : null;
  if (!scores) return base;
  const rounded = {} as Gains;
  for (const k of comparisons) {
    const d = scores.gains[k];
    rounded[k] = Number((Math.sign(d) * Math.round(Math.abs(d) / quantization) * quantization).toFixed(2));
  }
  return { ...base, gains: rounded };
}
