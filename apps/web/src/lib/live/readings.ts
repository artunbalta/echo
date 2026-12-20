import type { Voyage } from "../first/voyage";
import type { StudySession } from "../first/blindStudy";
import { learningRows } from "../knowable/learning";
import type { Visit } from "../knowable/visit";
import { probes } from "../knowable/challenge";
import { blank, round, studyVersion, type Entry, type Reading, type Series } from "./protocol";

const nll = (p: number) => round(-Math.log(p));
export function ferryReading(
  v: Voyage,
  kind: "ferry" | "pair" | "ticket",
  seconds: number,
  friend?: number[],
): Reading {
  const choices = v.choices.slice(1);
  const f = v.forecasts.slice(0, choices.length);
  if (kind === "ticket" && v.revisit !== undefined && v.tomorrow) {
    choices.push(v.revisit);
    f.push(v.tomorrow);
  }
  const scores = (key: "p" | "baseline") =>
    f.map((p, i) => nll(choices[i] === 0 ? p[key]! / 10000 : 1 - p[key]! / 10000));
  const hits = (p: number[]) => choices.filter((x, i) => x === p[i]).length;
  return {
    ...blank(kind),
    count: v.choices.length + (choices.length > 3 ? 1 : 0),
    seconds,
    phase: v.opened ? "finished" : "playing",
    log: f.length ? { echo: scores("p"), base: scores("baseline") } : {},
    ...(v.opened
      ? {
          hits: hits(f.map((x) => x.call)),
          ...(v.self ? { self: hits(v.self) } : {}),
          ...(friend ? { friend: hits(friend) } : {}),
        }
      : {}),
    ...(kind === "ticket" ? { returned: v.revisit !== undefined } : {}),
  };
}
function sequences(v: Visit) {
  const rows = learningRows(v)
    .filter((x) => !x.ignored)
    .slice(-120);
  const log: Series = rows.length
    ? {
        echo: rows.map((x) => round(x.loss)),
        base: rows.map((x) => round(x.baselineLoss)),
        neural: rows.map((x) => round(x.neuralLoss)),
        without: rows.map((x) => round(x.ablatedLoss)),
      }
    : {};
  return { count: rows.length, log };
}
export function villageReading(v: Visit, seconds: number): Reading {
  return { ...blank("village"), ...sequences(v), seconds };
}
export function studyReading(
  s: StudySession,
  seconds: number,
  entry: Pick<Entry, "entry" | "match" | "batch"> = { entry: "before", match: false },
): Reading {
  const c = s.visit.challenge;
  const log = sequences(s.visit).log;
  const r: Reading = {
    ...blank("study"),
    study: { ...entry, version: studyVersion },
    count: s.count,
    seconds,
    log,
    phase: s.count === 24 ? "finished" : "playing",
  };
  if (c?.late && s.noTrace && s.middle && s.tail && s.noNetworks && c.answers.length) {
    const brier = (p: number[]) => c.answers.map((y, i) => round((p[i] - (1 - y)) ** 2));
    if (entry.match && s.count === 24) {
      const group = (values: number[]) =>
        ["quick", "delay", "comfort"].map((k) =>
          round(probes.reduce((sum, [cost], i) => sum + (cost === k ? values[i] / 2 : 0), 0)),
        );
      r.study!.fit = { forecast: group(c.late.echo), rate: group(c.answers.map((y) => 1 - y)) };
    }
    r.probe = {
      middle: brier(s.middle),
      tail: brier(s.tail),
      noNetworks: brier(s.noNetworks),
      echo: brier(c.late.echo),
      base: brier(c.late.frequency),
      early: brier(c.early.echo),
      neural: brier(c.late.neural),
      without: brier(s.noTrace),
      context: brier(probes.map(([cost]) => ({ quick: 0.65, delay: 0.4, comfort: 0.45 })[cost])),
    };
  }
  return r;
}
